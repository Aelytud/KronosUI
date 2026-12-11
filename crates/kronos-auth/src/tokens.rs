//! Personal API tokens (`Authorization: Bearer kt_…`).
//!
//! Tokens are random 256-bit values shown to the user once; only their SHA-256 hash is stored
//! by the application. The application implements [`ApiTokenVerifier`] against its store.

use async_trait::async_trait;
use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use rand::Rng as _;
use sha2::{Digest, Sha256};

/// Identity behind a valid API token.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ApiTokenIdentity {
    pub subject: String,
    pub username: String,
    pub display_name: Option<String>,
    pub groups: Vec<String>,
    /// Optional permission allow-list (`None` = full account permissions).
    pub scopes: Option<Vec<String>>,
}

/// Looks up a token by its hash (see [`hash_api_token`]).
#[async_trait]
pub trait ApiTokenVerifier: Send + Sync + 'static {
    /// `Ok(None)` for unknown, revoked or expired tokens.
    async fn verify(&self, token: &str) -> anyhow::Result<Option<ApiTokenIdentity>>;
}

/// Generates a new token: `(plaintext shown once, hash to store)`.
pub fn generate_api_token() -> (String, String) {
    let mut bytes = [0u8; 32];
    rand::rng().fill_bytes(&mut bytes);
    let token = format!("kt_{}", URL_SAFE_NO_PAD.encode(bytes));
    let hash = hash_api_token(&token);
    (token, hash)
}

/// Hex SHA-256 of a token (high-entropy secrets do not need a slow KDF).
pub fn hash_api_token(token: &str) -> String {
    Sha256::digest(token.as_bytes())
        .iter()
        .fold(String::with_capacity(64), |mut s, b| {
            use std::fmt::Write as _;
            let _ = write!(s, "{b:02x}");
            s
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tokens_are_unique_and_hash_stable() {
        let (a, ha) = generate_api_token();
        let (b, _) = generate_api_token();
        assert!(a.starts_with("kt_"));
        assert_ne!(a, b);
        assert_eq!(hash_api_token(&a), ha);
        assert_eq!(ha.len(), 64);
    }
}
