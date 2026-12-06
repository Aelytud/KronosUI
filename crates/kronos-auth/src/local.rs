//! Local username/password accounts.
//!
//! * Passwords are argon2id PHC strings (`argon2` crate, OWASP-recommended defaults).
//! * Unknown users are verified against a dummy hash, so response time does not reveal which
//!   usernames exist.
//! * Login attempts are rate limited per client IP **and** per IP+username (`governor`).
//! * Storage is pluggable via [`UserStore`]: [`StaticUserStore`] reads `auth.local.users`; apps
//!   with a database implement the trait on their own user table.

use std::net::IpAddr;
use std::num::NonZeroU32;
use std::sync::{Arc, LazyLock};

use argon2::{Argon2, PasswordHasher, PasswordVerifier};
use async_trait::async_trait;
use governor::clock::{Clock, DefaultClock};
use governor::{DefaultKeyedRateLimiter, Quota, RateLimiter};
use kronos_http::ApiError;

use crate::config::{LocalConfig, LocalUserConfig};

/// A local account as seen by the authenticator.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LocalUser {
    pub username: String,
    /// argon2id PHC string.
    pub password_hash: String,
    pub display_name: Option<String>,
    pub email: Option<String>,
    pub groups: Vec<String>,
    pub disabled: bool,
}

/// Lookup of local accounts.
#[async_trait]
pub trait UserStore: Send + Sync + 'static {
    /// Returns the account for `username` (case-insensitive match recommended).
    async fn find(&self, username: &str) -> anyhow::Result<Option<LocalUser>>;
}

/// Accounts from `auth.local.users`.
#[derive(Debug, Clone, Default)]
pub struct StaticUserStore {
    users: Vec<LocalUserConfig>,
}

impl StaticUserStore {
    pub fn new(users: Vec<LocalUserConfig>) -> Self {
        Self { users }
    }
}

#[async_trait]
impl UserStore for StaticUserStore {
    async fn find(&self, username: &str) -> anyhow::Result<Option<LocalUser>> {
        Ok(self
            .users
            .iter()
            .find(|u| u.username.eq_ignore_ascii_case(username))
            .map(|u| LocalUser {
                username: u.username.clone(),
                password_hash: u.password_hash.clone(),
                display_name: u.display_name.clone(),
                email: u.email.clone(),
                groups: u.groups.clone(),
                disabled: false,
            }))
    }
}

/// Hashes a password as argon2id PHC string (used by `<app> hash-password` and user admin).
pub fn hash_password(password: &str) -> anyhow::Result<String> {
    let hash = Argon2::default()
        .hash_password(password.as_bytes())
        .map_err(|e| anyhow::anyhow!("password hashing failed: {e}"))?;
    Ok(hash.to_string())
}

/// Verifies `password` against a PHC string in constant time.
pub fn verify_password(password: &str, phc: &str) -> bool {
    Argon2::default()
        .verify_password(password.as_bytes(), phc)
        .is_ok()
}

static DUMMY_HASH: LazyLock<String> =
    LazyLock::new(|| hash_password("kronos-dummy-password").unwrap_or_default());

/// Rate limiting of login attempts.
pub(crate) struct LoginLimiter {
    per_user: DefaultKeyedRateLimiter<String>,
    per_ip: DefaultKeyedRateLimiter<IpAddr>,
}

impl std::fmt::Debug for LoginLimiter {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("LoginLimiter").finish_non_exhaustive()
    }
}

impl LoginLimiter {
    pub(crate) fn new(per_minute: u32) -> Self {
        let per_user = NonZeroU32::new(per_minute.max(1)).unwrap_or(NonZeroU32::MIN);
        let per_ip =
            NonZeroU32::new(per_minute.max(1).saturating_mul(4)).unwrap_or(NonZeroU32::MIN);
        Self {
            per_user: RateLimiter::keyed(Quota::per_minute(per_user)),
            per_ip: RateLimiter::keyed(Quota::per_minute(per_ip)),
        }
    }

    pub(crate) fn check(&self, ip: IpAddr, username: &str) -> Result<(), ApiError> {
        if self.per_ip.len() > 10_000 {
            self.per_ip.retain_recent();
            self.per_user.retain_recent();
        }
        let key = format!("{ip}|{}", username.to_ascii_lowercase());
        let result = self
            .per_ip
            .check_key(&ip)
            .and_then(|()| self.per_user.check_key(&key));
        result.map_err(|not_until| {
            let wait = not_until.wait_time_from(DefaultClock::default().now());
            tracing::warn!(%ip, username, "login rate limit exceeded");
            ApiError::too_many_requests(wait.as_secs().max(1))
        })
    }
}

/// Local login service.
#[derive(Clone)]
pub(crate) struct LocalAuth {
    store: Arc<dyn UserStore>,
    limiter: Arc<LoginLimiter>,
}

impl std::fmt::Debug for LocalAuth {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("LocalAuth").finish_non_exhaustive()
    }
}

impl LocalAuth {
    pub(crate) fn new(cfg: &LocalConfig, store: Option<Arc<dyn UserStore>>) -> Self {
        Self {
            store: store.unwrap_or_else(|| Arc::new(StaticUserStore::new(cfg.users.clone()))),
            limiter: Arc::new(LoginLimiter::new(cfg.max_attempts_per_minute)),
        }
    }

    /// Verifies credentials; `Ok(None)` for wrong credentials (uniform response).
    pub(crate) async fn login(
        &self,
        ip: IpAddr,
        username: &str,
        password: &str,
    ) -> Result<Option<LocalUser>, ApiError> {
        self.limiter.check(ip, username)?;
        let user = self
            .store
            .find(username.trim())
            .await
            .map_err(ApiError::internal)?;

        let password = password.to_string();
        let (hash, user) = match user {
            Some(u) if !u.disabled => (u.password_hash.clone(), Some(u)),
            _ => (DUMMY_HASH.clone(), None),
        };
        // argon2 is CPU-heavy: keep it off the async workers.
        let ok = tokio::task::spawn_blocking(move || verify_password(&password, &hash))
            .await
            .map_err(ApiError::internal)?;
        Ok(user.filter(|_| ok))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_and_verify() {
        let phc = hash_password("correct horse").unwrap();
        assert!(phc.starts_with("$argon2id$"));
        assert!(verify_password("correct horse", &phc));
        assert!(!verify_password("wrong", &phc));
        assert!(!verify_password("x", "not-a-phc"));
    }

    #[tokio::test]
    async fn login_flow_and_rate_limit() {
        let cfg = LocalConfig {
            enabled: true,
            users: vec![LocalUserConfig {
                username: "admin".into(),
                password_hash: hash_password("s3cret").unwrap(),
                display_name: None,
                email: None,
                groups: vec!["admins".into()],
            }],
            max_attempts_per_minute: 3,
        };
        let auth = LocalAuth::new(&cfg, None);
        let ip: IpAddr = "192.0.2.1".parse().unwrap();
        assert!(auth.login(ip, "ADMIN", "s3cret").await.unwrap().is_some());
        assert!(auth.login(ip, "admin", "nope").await.unwrap().is_none());
        assert!(auth.login(ip, "admin", "nope").await.unwrap().is_none());
        let err = auth.login(ip, "admin", "s3cret").await.unwrap_err();
        assert_eq!(err.status(), http::StatusCode::TOO_MANY_REQUESTS);
        // unknown user: same shape of answer
        let other: IpAddr = "192.0.2.2".parse().unwrap();
        assert!(auth.login(other, "ghost", "x").await.unwrap().is_none());
    }
}
