use std::collections::BTreeMap;

use ipnet::IpNet;
use kronos_config::Validator;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use url::Url;

/// Minimum length of `auth.session.secret`.
pub const MIN_SECRET_LEN: usize = 32;

/// `auth:` section of every application config.
///
/// Several methods can be enabled at once (e.g. forward auth for browsers behind the Authentik
/// outpost **and** local accounts as break-glass). Resolution order per request:
/// session cookie → `Authorization: Bearer` (API tokens, if the app supports them) →
/// forward-auth headers → dev user.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct AuthConfig {
    pub session: SessionConfig,
    /// Application role → identity-provider groups granting it, e.g. `admin: ["authentik Admins"]`.
    pub roles: BTreeMap<String, Vec<String>>,
    pub oidc: OidcConfig,
    pub forward_auth: ForwardAuthConfig,
    pub local: LocalConfig,
    pub dev: DevConfig,
}

/// Encrypted, stateless session cookie (used by `oidc` and `local`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct SessionConfig {
    /// Secret (≥ 32 chars) the cookie encryption key is derived from. Provide via env, e.g.
    /// `<APP>_AUTH__SESSION__SECRET`; generate with `openssl rand -base64 48`.
    pub secret: Option<String>,
    /// Cookie name. Gets the `__Host-` prefix automatically when `secure` and no `domain`.
    pub cookie_name: String,
    /// Cookie `Domain` attribute. Leave empty (host-only cookie) unless sessions must be shared
    /// across sub-domains.
    pub cookie_domain: Option<String>,
    /// `Secure` cookie attribute. Only disable for plain-http local development.
    pub secure: bool,
    /// Idle timeout: the session is renewed on activity once half of it has elapsed.
    pub ttl_secs: u64,
    /// Absolute lifetime after login regardless of activity.
    pub max_lifetime_secs: u64,
}

impl Default for SessionConfig {
    fn default() -> Self {
        Self {
            secret: None,
            cookie_name: "session".to_string(),
            cookie_domain: None,
            secure: true,
            ttl_secs: 8 * 3600,
            max_lifetime_secs: 7 * 24 * 3600,
        }
    }
}

/// `OpenID` Connect (Authorization Code + PKCE), e.g. an Authentik OAuth2/OIDC provider.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct OidcConfig {
    pub enabled: bool,
    /// Label of the login button.
    pub display_name: String,
    /// Issuer URL, e.g. `https://auth.example.com/application/o/<slug>/`.
    pub issuer_url: Option<Url>,
    pub client_id: String,
    /// Confidential client secret (via env). Omit for public clients.
    pub client_secret: Option<String>,
    /// Defaults to `<server.public_url>/api/v1/auth/oidc/callback`.
    pub redirect_url: Option<Url>,
    pub scopes: Vec<String>,
    /// Claim holding the user's groups (Authentik: `groups`).
    pub groups_claim: String,
    /// Keep access/refresh tokens in the session so the app can call the `IdP` API on behalf of
    /// the user (tokens are refreshed automatically). Increases cookie size.
    pub keep_tokens: bool,
    /// RP-initiated logout endpoint; the frontend is redirected there after logout.
    pub end_session_url: Option<Url>,
}

impl Default for OidcConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            display_name: "Authentik".to_string(),
            issuer_url: None,
            client_id: String::new(),
            client_secret: None,
            redirect_url: None,
            scopes: vec!["openid".into(), "profile".into(), "email".into()],
            groups_claim: "groups".to_string(),
            keep_tokens: false,
            end_session_url: None,
        }
    }
}

/// Identity headers set by a trusted reverse proxy, e.g. the Authentik proxy outpost
/// (`X-authentik-*`) in forward-auth mode.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct ForwardAuthConfig {
    pub enabled: bool,
    /// Only requests whose TCP peer is in one of these networks may assert identity headers.
    /// Required (fail-closed) when enabled.
    #[schemars(with = "Vec<String>")]
    pub trusted_proxies: Vec<IpNet>,
    /// Optional shared secret the proxy must send in `shared_secret_header` (defence in depth).
    pub shared_secret: Option<String>,
    pub shared_secret_header: String,
    pub headers: ForwardAuthHeaders,
    /// Where the frontend sends the user on logout (Authentik: `/outpost.goauthentik.io/sign_out`).
    pub sign_out_url: Option<String>,
}

impl Default for ForwardAuthConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            trusted_proxies: Vec::new(),
            shared_secret: None,
            shared_secret_header: "x-kronos-proxy-secret".to_string(),
            headers: ForwardAuthHeaders::default(),
            sign_out_url: Some("/outpost.goauthentik.io/sign_out".to_string()),
        }
    }
}

/// Header names (defaults match the Authentik proxy outpost).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct ForwardAuthHeaders {
    pub uid: String,
    pub username: String,
    pub name: String,
    pub email: String,
    pub groups: String,
    /// Separator of the groups header (Authentik: `|`).
    pub groups_separator: String,
}

impl Default for ForwardAuthHeaders {
    fn default() -> Self {
        Self {
            uid: "x-authentik-uid".to_string(),
            username: "x-authentik-username".to_string(),
            name: "x-authentik-name".to_string(),
            email: "x-authentik-email".to_string(),
            groups: "x-authentik-groups".to_string(),
            groups_separator: "|".to_string(),
        }
    }
}

/// Built-in username/password accounts (argon2id), for setups without an identity provider or
/// as break-glass access.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct LocalConfig {
    pub enabled: bool,
    /// Static accounts from the config file. Apps with a database may provide their own
    /// `UserStore` instead (then this list is ignored).
    pub users: Vec<LocalUserConfig>,
    /// Failed login attempts allowed per client IP and username per minute.
    pub max_attempts_per_minute: u32,
}

impl Default for LocalConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            users: Vec::new(),
            max_attempts_per_minute: 5,
        }
    }
}

/// A statically configured local account.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct LocalUserConfig {
    pub username: String,
    /// PHC string from `<app> hash-password` (argon2id).
    pub password_hash: String,
    #[serde(default)]
    pub display_name: Option<String>,
    #[serde(default)]
    pub email: Option<String>,
    #[serde(default)]
    pub groups: Vec<String>,
}

/// Fixed identity for local development. Never enable in production.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct DevConfig {
    pub enabled: bool,
    pub username: String,
    pub groups: Vec<String>,
}

impl Default for DevConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            username: "dev".to_string(),
            groups: vec!["admins".to_string()],
        }
    }
}

impl AuthConfig {
    /// Whether any method that issues session cookies is enabled.
    pub fn uses_sessions(&self) -> bool {
        self.oidc.enabled || self.local.enabled
    }

    /// Validates the section; call inside `v.section("auth", |v| cfg.auth.validate(v, has_public_url))`.
    pub fn validate(&self, v: &mut Validator, has_public_url: bool) {
        let any = self.oidc.enabled
            || self.forward_auth.enabled
            || self.local.enabled
            || self.dev.enabled;
        v.check(
            any,
            "",
            "enable at least one of oidc, forward_auth, local or dev",
        );

        if self.uses_sessions() {
            let len = self.session.secret.as_deref().map_or(0, |s| s.trim().len());
            v.check(
                len >= MIN_SECRET_LEN,
                "session.secret",
                format!("required (≥ {MIN_SECRET_LEN} chars) when oidc or local is enabled"),
            );
        }
        v.check(
            self.session.ttl_secs >= 60,
            "session.ttl_secs",
            "must be ≥ 60",
        );
        v.check(
            self.session.max_lifetime_secs >= self.session.ttl_secs,
            "session.max_lifetime_secs",
            "must be ≥ session.ttl_secs",
        );

        if self.oidc.enabled {
            v.section("oidc", |v| {
                v.check(self.oidc.issuer_url.is_some(), "issuer_url", "required");
                v.check(
                    !self.oidc.client_id.trim().is_empty(),
                    "client_id",
                    "required",
                );
                v.check(
                    self.oidc.redirect_url.is_some() || has_public_url,
                    "redirect_url",
                    "required unless server.public_url is set",
                );
                v.check(
                    self.oidc.scopes.iter().any(|s| s == "openid"),
                    "scopes",
                    "must contain 'openid'",
                );
            });
        }

        if self.forward_auth.enabled {
            v.section("forward_auth", |v| {
                v.check(
                    !self.forward_auth.trusted_proxies.is_empty(),
                    "trusted_proxies",
                    "required when forward_auth is enabled (fail-closed)",
                );
                if let Some(secret) = &self.forward_auth.shared_secret {
                    v.check(
                        secret.trim().len() >= 16,
                        "shared_secret",
                        "must be ≥ 16 chars",
                    );
                }
            });
        }

        if self.local.enabled {
            v.section("local", |v| {
                for (i, user) in self.local.users.iter().enumerate() {
                    v.check(
                        user.password_hash.starts_with("$argon2id$"),
                        &format!("users[{i}].password_hash"),
                        "must be an argon2id PHC string (use `<app> hash-password`)",
                    );
                }
                v.check(
                    self.local.max_attempts_per_minute > 0,
                    "max_attempts_per_minute",
                    "must be > 0",
                );
            });
        }
    }
}
