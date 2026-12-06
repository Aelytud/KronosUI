//! Stateless, encrypted session cookies.
//!
//! * Key: HKDF-SHA256(`auth.session.secret`, info = `kronos-session-v1`) → AES-256-GCM key.
//! * Value: `base64url(nonce || ciphertext)`; the cookie *purpose* is bound as associated data,
//!   so an OIDC transaction cookie can never be replayed as a session (and vice versa).
//! * Payloads above one cookie are split into `<name>`, `<name>.1`, … (max 4 chunks).
//! * Cookies are `HttpOnly`, `SameSite=Lax`, `Secure` and `__Host-` prefixed by default.

use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::{Aes256Gcm, Key, Nonce};
use axum_extra::extract::CookieJar;
use axum_extra::extract::cookie::{Cookie, SameSite};
use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use chrono::Utc;
use hkdf::Hkdf;
use rand::Rng as _;
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use sha2::Sha256;

use crate::config::SessionConfig;
use crate::principal::Principal;

const NONCE_LEN: usize = 12;
const CHUNK_BYTES: usize = 3800;
const MAX_CHUNKS: usize = 4;

/// OIDC tokens kept in the session when `auth.oidc.keep_tokens` is enabled.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct OidcTokens {
    pub access_token: String,
    pub refresh_token: Option<String>,
    /// Unix seconds.
    pub expires_at: i64,
}

/// Session payload stored in the cookie.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Session {
    pub principal: Principal,
    pub tokens: Option<OidcTokens>,
    /// Unix seconds of the login (bounds the absolute lifetime).
    pub issued_at: i64,
    /// Unix seconds of idle expiry.
    pub expires_at: i64,
}

/// Errors decoding a cookie. Always treated as "not authenticated".
#[derive(Debug, thiserror::Error)]
pub enum SessionError {
    #[error("malformed cookie")]
    Malformed,
    #[error("cookie authentication failed")]
    Tampered,
    #[error("session payload too large ({0} bytes)")]
    TooLarge(usize),
    #[error("encryption failed")]
    Encrypt,
}

/// Encrypts/decrypts cookie payloads and manages cookie attributes.
#[derive(Clone)]
pub struct SessionCodec {
    key: Key<Aes256Gcm>,
    cookie_name: String,
    domain: Option<String>,
    secure: bool,
    ttl_secs: i64,
    max_lifetime_secs: i64,
}

impl std::fmt::Debug for SessionCodec {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("SessionCodec")
            .field("cookie_name", &self.cookie_name)
            .field("secure", &self.secure)
            .finish_non_exhaustive()
    }
}

/// Cookie purposes (bound as AEAD associated data).
#[derive(Debug, Clone, Copy)]
pub(crate) enum Purpose {
    Session,
    OidcTransaction,
}

impl Purpose {
    fn aad(self) -> &'static [u8] {
        match self {
            Self::Session => b"kronos/session",
            Self::OidcTransaction => b"kronos/oidc-tx",
        }
    }
}

impl SessionCodec {
    /// Derives the cookie key from `cfg.secret`. Panics never; an empty secret is rejected by
    /// config validation, here it yields an error.
    pub fn new(cfg: &SessionConfig) -> Result<Self, SessionError> {
        let secret = cfg.secret.as_deref().unwrap_or_default();
        if secret.trim().is_empty() {
            return Err(SessionError::Encrypt);
        }
        let hk = Hkdf::<Sha256>::new(Some(b"kronos-auth"), secret.as_bytes());
        let mut okm = [0u8; 32];
        hk.expand(b"kronos-session-v1", &mut okm)
            .map_err(|_| SessionError::Encrypt)?;
        let key = Key::<Aes256Gcm>::from(okm);

        let cookie_name = cookie_name_for(cfg);
        Ok(Self {
            key,
            cookie_name,
            domain: cfg.cookie_domain.clone(),
            secure: cfg.secure,
            ttl_secs: i64::try_from(cfg.ttl_secs).unwrap_or(i64::MAX),
            max_lifetime_secs: i64::try_from(cfg.max_lifetime_secs).unwrap_or(i64::MAX),
        })
    }

    pub fn cookie_name(&self) -> &str {
        &self.cookie_name
    }

    /// Whether `name` is one of this codec's cookies (session chunks or the OIDC transaction).
    pub fn owns_cookie(&self, name: &str) -> bool {
        is_session_cookie(&self.cookie_name, name)
    }

    pub(crate) fn tx_cookie_name(&self) -> String {
        tx_cookie_name_for(&self.cookie_name)
    }

    pub(crate) fn seal<T: Serialize>(
        &self,
        purpose: Purpose,
        value: &T,
    ) -> Result<String, SessionError> {
        let plaintext = serde_json::to_vec(value).map_err(|_| SessionError::Encrypt)?;
        let mut nonce_bytes = [0u8; NONCE_LEN];
        rand::rng().fill_bytes(&mut nonce_bytes);
        let nonce = Nonce::from(nonce_bytes);
        let ciphertext = Aes256Gcm::new(&self.key)
            .encrypt(
                &nonce,
                Payload {
                    msg: &plaintext,
                    aad: purpose.aad(),
                },
            )
            .map_err(|_| SessionError::Encrypt)?;
        let mut out = Vec::with_capacity(NONCE_LEN + ciphertext.len());
        out.extend_from_slice(&nonce_bytes);
        out.extend_from_slice(&ciphertext);
        Ok(URL_SAFE_NO_PAD.encode(out))
    }

    pub(crate) fn open<T: DeserializeOwned>(
        &self,
        purpose: Purpose,
        token: &str,
    ) -> Result<T, SessionError> {
        let bytes = URL_SAFE_NO_PAD
            .decode(token)
            .map_err(|_| SessionError::Malformed)?;
        if bytes.len() <= NONCE_LEN {
            return Err(SessionError::Malformed);
        }
        let (nonce_bytes, ciphertext) = bytes.split_at(NONCE_LEN);
        let nonce_arr: [u8; NONCE_LEN] = nonce_bytes
            .try_into()
            .map_err(|_| SessionError::Malformed)?;
        let plaintext = Aes256Gcm::new(&self.key)
            .decrypt(
                &Nonce::from(nonce_arr),
                Payload {
                    msg: ciphertext,
                    aad: purpose.aad(),
                },
            )
            .map_err(|_| SessionError::Tampered)?;
        serde_json::from_slice(&plaintext).map_err(|_| SessionError::Malformed)
    }

    /// Creates a fresh session for `principal`.
    pub fn new_session(&self, principal: Principal, tokens: Option<OidcTokens>) -> Session {
        let now = Utc::now().timestamp();
        Session {
            principal,
            tokens,
            issued_at: now,
            expires_at: now.saturating_add(self.ttl_secs),
        }
    }

    /// Reads and validates the session from the jar. `None` if absent, invalid or expired.
    pub fn read(&self, jar: &CookieJar) -> Option<Session> {
        let mut token = jar.get(&self.cookie_name)?.value().to_string();
        for i in 1..MAX_CHUNKS {
            match jar.get(&format!("{}.{i}", self.cookie_name)) {
                Some(c) => token.push_str(c.value()),
                None => break,
            }
        }
        let session: Session = match self.open(Purpose::Session, &token) {
            Ok(s) => s,
            Err(err) => {
                tracing::debug!(error = %err, "ignoring invalid session cookie");
                return None;
            }
        };
        let now = Utc::now().timestamp();
        if session.expires_at <= now
            || session.issued_at.saturating_add(self.max_lifetime_secs) <= now
        {
            return None;
        }
        Some(session)
    }

    /// Whether the session should be re-issued (more than half of the idle TTL elapsed).
    pub fn needs_renewal(&self, session: &Session) -> bool {
        session.expires_at - Utc::now().timestamp() < self.ttl_secs / 2
    }

    /// Extends the idle expiry (bounded by the absolute lifetime).
    pub fn renew(&self, mut session: Session) -> Session {
        let now = Utc::now().timestamp();
        session.expires_at = now
            .saturating_add(self.ttl_secs)
            .min(session.issued_at.saturating_add(self.max_lifetime_secs));
        session
    }

    /// Writes `session` into the jar (chunked), removing stale chunks.
    pub fn write(&self, mut jar: CookieJar, session: &Session) -> Result<CookieJar, SessionError> {
        let token = self.seal(Purpose::Session, session)?;
        let chunks: Vec<&str> = token
            .as_bytes()
            .chunks(CHUNK_BYTES)
            .map(|c| std::str::from_utf8(c).unwrap_or_default())
            .collect();
        if chunks.len() > MAX_CHUNKS {
            return Err(SessionError::TooLarge(token.len()));
        }
        let max_age = (session.expires_at - Utc::now().timestamp()).max(0);
        for (i, chunk) in chunks.iter().enumerate() {
            let name = self.chunk_name(i);
            jar = jar.add(self.cookie(name, (*chunk).to_string(), Some(max_age)));
        }
        for i in chunks.len()..MAX_CHUNKS {
            let name = self.chunk_name(i);
            if jar.get(&name).is_some() {
                jar = jar.add(self.removal(name));
            }
        }
        Ok(jar)
    }

    /// Removes all session cookies.
    pub fn clear(&self, mut jar: CookieJar) -> CookieJar {
        for i in 0..MAX_CHUNKS {
            let name = self.chunk_name(i);
            if i == 0 || jar.get(&name).is_some() {
                jar = jar.add(self.removal(name));
            }
        }
        jar
    }

    fn chunk_name(&self, i: usize) -> String {
        if i == 0 {
            self.cookie_name.clone()
        } else {
            format!("{}.{i}", self.cookie_name)
        }
    }

    pub(crate) fn cookie(
        &self,
        name: String,
        value: String,
        max_age_secs: Option<i64>,
    ) -> Cookie<'static> {
        let mut c = Cookie::build((name, value))
            .path("/")
            .http_only(true)
            .secure(self.secure)
            .same_site(SameSite::Lax);
        if let Some(domain) = &self.domain {
            c = c.domain(domain.clone());
        }
        if let Some(secs) = max_age_secs {
            c = c.max_age(time::Duration::seconds(secs));
        }
        c.build()
    }

    pub(crate) fn removal(&self, name: String) -> Cookie<'static> {
        let mut c = self.cookie(name, String::new(), None);
        c.make_removal();
        c
    }
}

/// Effective session cookie name (`__Host-` prefix when secure and host-only).
pub(crate) fn cookie_name_for(cfg: &SessionConfig) -> String {
    if cfg.secure && cfg.cookie_domain.is_none() {
        format!("__Host-{}", cfg.cookie_name)
    } else {
        cfg.cookie_name.clone()
    }
}

fn tx_cookie_name_for(cookie_name: &str) -> String {
    if cookie_name.starts_with("__Host-") {
        format!("{cookie_name}-oidc")
    } else {
        format!("{cookie_name}_oidc")
    }
}

/// Whether `name` is the session cookie `base`, one of its chunks, or its OIDC transaction cookie.
pub(crate) fn is_session_cookie(base: &str, name: &str) -> bool {
    name == base
        || name == tx_cookie_name_for(base)
        || name
            .strip_prefix(base)
            .and_then(|rest| rest.strip_prefix('.'))
            .is_some_and(|n| n.parse::<u8>().is_ok())
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use super::*;
    use crate::principal::AuthMethod;

    fn codec(secure: bool) -> SessionCodec {
        SessionCodec::new(&SessionConfig {
            secret: Some("0123456789abcdef0123456789abcdef".into()),
            secure,
            ..SessionConfig::default()
        })
        .unwrap()
    }

    fn principal(groups: usize) -> Principal {
        Principal::new(
            "uid-1",
            "elia",
            (0..groups)
                .map(|i| format!("group-with-a-fairly-long-name-{i}"))
                .collect(),
            AuthMethod::Oidc,
            &BTreeMap::new(),
        )
    }

    fn jar_from(set: &CookieJar) -> CookieJar {
        // Simulate the browser sending back the cookies we set.
        let mut jar = CookieJar::new();
        for c in set.iter() {
            if !c.value().is_empty() {
                jar = jar.add(Cookie::new(c.name().to_string(), c.value().to_string()));
            }
        }
        jar
    }

    #[test]
    fn host_prefix_and_roundtrip() {
        let codec = codec(true);
        assert_eq!(codec.cookie_name(), "__Host-session");
        assert!(codec.owns_cookie("__Host-session"));
        assert!(codec.owns_cookie("__Host-session.2"));
        assert!(codec.owns_cookie("__Host-session-oidc"));
        assert!(!codec.owns_cookie("__Host-session.x"));
        assert!(!codec.owns_cookie("other"));
        let session = codec.new_session(principal(2), None);
        let set = codec.write(CookieJar::new(), &session).unwrap();
        let back = codec.read(&jar_from(&set)).unwrap();
        assert_eq!(back, session);
    }

    #[test]
    fn large_sessions_are_chunked() {
        let codec = codec(false);
        let session = codec.new_session(principal(120), None);
        let set = codec.write(CookieJar::new(), &session).unwrap();
        assert!(set.get("session.1").is_some());
        assert_eq!(codec.read(&jar_from(&set)).unwrap(), session);
    }

    #[test]
    fn tampered_wrong_purpose_and_wrong_key_are_rejected() {
        let codec = codec(false);
        let session = codec.new_session(principal(1), None);
        let token = codec.seal(Purpose::Session, &session).unwrap();

        assert!(
            codec
                .open::<Session>(Purpose::OidcTransaction, &token)
                .is_err()
        );

        let mut bytes = URL_SAFE_NO_PAD.decode(&token).unwrap();
        let last = bytes.len() - 1;
        bytes[last] ^= 1;
        assert!(
            codec
                .open::<Session>(Purpose::Session, &URL_SAFE_NO_PAD.encode(bytes))
                .is_err()
        );

        let other = SessionCodec::new(&SessionConfig {
            secret: Some("another-secret-another-secret-123".into()),
            secure: false,
            ..SessionConfig::default()
        })
        .unwrap();
        assert!(other.open::<Session>(Purpose::Session, &token).is_err());
    }

    #[test]
    fn expired_sessions_are_ignored() {
        let codec = codec(false);
        let mut session = codec.new_session(principal(1), None);
        session.expires_at = Utc::now().timestamp() - 1;
        let set = codec.write(CookieJar::new(), &session).unwrap();
        assert!(codec.read(&jar_from(&set)).is_none());
    }
}
