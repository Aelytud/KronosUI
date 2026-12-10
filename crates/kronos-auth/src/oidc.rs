//! `OpenID` Connect Authorization Code flow with PKCE (`openidconnect` crate).
//!
//! The provider metadata is discovered lazily (first login) so the app starts even when the `IdP`
//! is temporarily unreachable. State, nonce and PKCE verifier travel in a short-lived encrypted
//! transaction cookie.

use std::collections::BTreeMap;

use axum_extra::extract::CookieJar;
use chrono::Utc;
use openidconnect::core::{
    CoreAuthDisplay, CoreAuthPrompt, CoreAuthenticationFlow, CoreErrorResponseType,
    CoreGenderClaim, CoreJsonWebKey, CoreJweContentEncryptionAlgorithm, CoreJwsSigningAlgorithm,
    CoreProviderMetadata, CoreRevocableToken, CoreRevocationErrorResponse,
    CoreTokenIntrospectionResponse, CoreTokenType,
};
use openidconnect::{
    AdditionalClaims, AuthorizationCode, Client, ClientId, ClientSecret, CsrfToken,
    EmptyExtraTokenFields, EndpointMaybeSet, EndpointNotSet, EndpointSet, IdTokenFields, IssuerUrl,
    Nonce, OAuth2TokenResponse, PkceCodeChallenge, PkceCodeVerifier, RedirectUrl, RefreshToken,
    Scope, StandardErrorResponse, StandardTokenResponse, TokenResponse,
};
use serde::{Deserialize, Serialize};
use subtle::ConstantTimeEq;
use tokio::sync::OnceCell;
use url::Url;

use crate::config::OidcConfig;
use crate::principal::{AuthMethod, Principal};
use crate::session::{OidcTokens, Purpose, SessionCodec};

const TX_TTL_SECS: i64 = 600;
const DEFAULT_TOKEN_TTL_SECS: i64 = 300;
/// Refresh access tokens this long before they expire.
const REFRESH_SKEW_SECS: i64 = 60;

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
pub(crate) struct ExtraClaims(BTreeMap<String, serde_json::Value>);
impl AdditionalClaims for ExtraClaims {}

type IdFields = IdTokenFields<
    ExtraClaims,
    EmptyExtraTokenFields,
    CoreGenderClaim,
    CoreJweContentEncryptionAlgorithm,
    CoreJwsSigningAlgorithm,
>;
type TokenResp = StandardTokenResponse<IdFields, CoreTokenType>;
type OidcClient = Client<
    ExtraClaims,
    CoreAuthDisplay,
    CoreGenderClaim,
    CoreJweContentEncryptionAlgorithm,
    CoreJsonWebKey,
    CoreAuthPrompt,
    StandardErrorResponse<CoreErrorResponseType>,
    TokenResp,
    CoreTokenIntrospectionResponse,
    CoreRevocableToken,
    CoreRevocationErrorResponse,
    EndpointSet,
    EndpointNotSet,
    EndpointNotSet,
    EndpointNotSet,
    EndpointMaybeSet,
    EndpointMaybeSet,
>;

/// OIDC failures. Surfaced to the browser as a redirect to `/login?error=<code>`.
#[derive(Debug, thiserror::Error)]
pub enum OidcError {
    #[error("identity provider unavailable: {0}")]
    Provider(String),
    #[error("login transaction missing or expired")]
    Transaction,
    #[error("identity provider returned an error: {0}")]
    Denied(String),
    #[error("token verification failed: {0}")]
    Verification(String),
}

impl OidcError {
    pub(crate) fn code(&self) -> &'static str {
        match self {
            Self::Provider(_) => "oidc_unavailable",
            Self::Transaction => "oidc_expired",
            Self::Denied(_) => "oidc_denied",
            Self::Verification(_) => "oidc_invalid",
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
struct Transaction {
    state: String,
    nonce: String,
    pkce_verifier: String,
    return_to: String,
    expires_at: i64,
}

/// Successful login result.
#[derive(Debug)]
pub(crate) struct Completed {
    pub principal: Principal,
    pub tokens: Option<OidcTokens>,
    pub return_to: String,
}

pub(crate) struct Oidc {
    cfg: OidcConfig,
    issuer: IssuerUrl,
    redirect: RedirectUrl,
    http: openidconnect::reqwest::Client,
    client: OnceCell<OidcClient>,
}

impl std::fmt::Debug for Oidc {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Oidc")
            .field("issuer", &self.issuer.as_str())
            .field("client_id", &self.cfg.client_id)
            .finish_non_exhaustive()
    }
}

impl Oidc {
    pub(crate) fn new(cfg: OidcConfig, public_url: Option<&Url>) -> anyhow::Result<Self> {
        let issuer = cfg
            .issuer_url
            .as_ref()
            .ok_or_else(|| anyhow::anyhow!("auth.oidc.issuer_url is required"))?;
        let issuer = IssuerUrl::new(issuer.as_str().trim_end_matches('/').to_string() + "/")
            .map_err(|e| anyhow::anyhow!("invalid auth.oidc.issuer_url: {e}"))?;
        let redirect = match (&cfg.redirect_url, public_url) {
            (Some(url), _) => url.clone(),
            (None, Some(base)) => base.join("/api/v1/auth/oidc/callback")?,
            (None, None) => {
                anyhow::bail!("auth.oidc.redirect_url or server.public_url is required")
            }
        };
        let redirect = RedirectUrl::from_url(redirect);
        let http = openidconnect::reqwest::ClientBuilder::new()
            .redirect(openidconnect::reqwest::redirect::Policy::none())
            .timeout(std::time::Duration::from_secs(10))
            .build()?;
        Ok(Self {
            cfg,
            issuer,
            redirect,
            http,
            client: OnceCell::new(),
        })
    }

    pub(crate) fn display_name(&self) -> &str {
        &self.cfg.display_name
    }

    pub(crate) fn end_session_url(&self) -> Option<&Url> {
        self.cfg.end_session_url.as_ref()
    }

    async fn client(&self) -> Result<&OidcClient, OidcError> {
        self.client
            .get_or_try_init(|| async {
                let metadata =
                    CoreProviderMetadata::discover_async(self.issuer.clone(), &self.http)
                        .await
                        .map_err(|e| OidcError::Provider(format!("discovery failed: {e}")))?;
                Ok(OidcClient::from_provider_metadata(
                    metadata,
                    ClientId::new(self.cfg.client_id.clone()),
                    self.cfg
                        .client_secret
                        .clone()
                        .filter(|s| !s.is_empty())
                        .map(ClientSecret::new),
                )
                .set_redirect_uri(self.redirect.clone()))
            })
            .await
    }

    /// Starts the login: returns the authorization URL and the jar with the transaction cookie.
    pub(crate) async fn begin(
        &self,
        codec: &SessionCodec,
        jar: CookieJar,
        return_to: &str,
    ) -> Result<(CookieJar, Url), OidcError> {
        let client = self.client().await?;
        let (challenge, verifier) = PkceCodeChallenge::new_random_sha256();
        let mut req = client.authorize_url(
            CoreAuthenticationFlow::AuthorizationCode,
            CsrfToken::new_random,
            Nonce::new_random,
        );
        for scope in self.cfg.scopes.iter().filter(|s| *s != "openid") {
            req = req.add_scope(Scope::new(scope.clone()));
        }
        let (url, state, nonce) = req.set_pkce_challenge(challenge).url();

        let tx = Transaction {
            state: state.secret().clone(),
            nonce: nonce.secret().clone(),
            pkce_verifier: verifier.secret().clone(),
            return_to: return_to.to_string(),
            expires_at: Utc::now().timestamp() + TX_TTL_SECS,
        };
        let sealed = codec
            .seal(Purpose::OidcTransaction, &tx)
            .map_err(|_| OidcError::Transaction)?;
        let cookie = codec.cookie(codec.tx_cookie_name(), sealed, Some(TX_TTL_SECS));
        Ok((jar.add(cookie), url))
    }

    /// Completes the login from the callback query.
    pub(crate) async fn complete(
        &self,
        codec: &SessionCodec,
        jar: CookieJar,
        query: CallbackQuery,
        role_map: &BTreeMap<String, Vec<String>>,
    ) -> (CookieJar, Result<Completed, OidcError>) {
        let tx_name = codec.tx_cookie_name();
        let tx: Option<Transaction> = jar
            .get(&tx_name)
            .and_then(|c| codec.open(Purpose::OidcTransaction, c.value()).ok());
        let jar = jar.add(codec.removal(tx_name));
        let result = self.finish(tx, query, role_map).await;
        (jar, result)
    }

    async fn finish(
        &self,
        tx: Option<Transaction>,
        query: CallbackQuery,
        role_map: &BTreeMap<String, Vec<String>>,
    ) -> Result<Completed, OidcError> {
        if let Some(err) = query.error {
            return Err(OidcError::Denied(format!(
                "{err}: {}",
                query.error_description.unwrap_or_default()
            )));
        }
        let tx = tx
            .filter(|t| t.expires_at > Utc::now().timestamp())
            .ok_or(OidcError::Transaction)?;
        let state = query.state.unwrap_or_default();
        if !bool::from(state.as_bytes().ct_eq(tx.state.as_bytes())) {
            return Err(OidcError::Transaction);
        }
        let code = query
            .code
            .filter(|c| !c.is_empty())
            .ok_or_else(|| OidcError::Denied("missing authorization code".into()))?;

        let client = self.client().await?;
        let token = client
            .exchange_code(AuthorizationCode::new(code))
            .map_err(|e| OidcError::Provider(e.to_string()))?
            .set_pkce_verifier(PkceCodeVerifier::new(tx.pkce_verifier))
            .request_async(&self.http)
            .await
            .map_err(|e| OidcError::Provider(format!("code exchange failed: {e}")))?;

        let id_token = token
            .id_token()
            .ok_or_else(|| OidcError::Verification("no id_token in response".into()))?;
        let claims = id_token
            .claims(&client.id_token_verifier(), &Nonce::new(tx.nonce))
            .map_err(|e| OidcError::Verification(e.to_string()))?;

        let mut groups = extract_groups(&claims.additional_claims().0, &self.cfg.groups_claim);
        if groups.is_none()
            && let Ok(req) =
                client.user_info(token.access_token().clone(), Some(claims.subject().clone()))
        {
            match req
                .request_async::<ExtraClaims, _, CoreGenderClaim>(&self.http)
                .await
            {
                Ok(info) => {
                    groups = extract_groups(&info.additional_claims().0, &self.cfg.groups_claim);
                }
                Err(err) => {
                    tracing::warn!(error = %err, "OIDC userinfo lookup failed; continuing without groups");
                }
            }
        }

        let subject = claims.subject().as_str().to_string();
        let email = claims.email().map(|e| e.as_str().to_string());
        let username = claims
            .preferred_username()
            .map(|u| u.as_str().to_string())
            .or_else(|| email.clone())
            .unwrap_or_else(|| subject.clone());
        let mut principal = Principal::new(
            subject,
            username,
            groups.unwrap_or_default(),
            AuthMethod::Oidc,
            role_map,
        );
        principal.email = email;
        principal.display_name = claims
            .name()
            .and_then(|n| n.get(None))
            .map(|n| n.as_str().to_string());

        let tokens = self.cfg.keep_tokens.then(|| tokens_from(&token, None));
        Ok(Completed {
            principal,
            tokens,
            return_to: tx.return_to,
        })
    }

    /// Refreshes `tokens` if they expire within the skew. `Ok(None)` = still valid.
    pub(crate) async fn refresh_if_needed(
        &self,
        tokens: &OidcTokens,
    ) -> Result<Option<OidcTokens>, OidcError> {
        let now = Utc::now().timestamp();
        if tokens.expires_at > now + REFRESH_SKEW_SECS {
            return Ok(None);
        }
        let Some(refresh) = tokens.refresh_token.clone() else {
            return if tokens.expires_at <= now {
                Err(OidcError::Transaction)
            } else {
                Ok(None)
            };
        };
        let client = self.client().await?;
        let resp = client
            .exchange_refresh_token(&RefreshToken::new(refresh.clone()))
            .map_err(|e| OidcError::Provider(e.to_string()))?
            .request_async(&self.http)
            .await
            .map_err(|err| match err {
                openidconnect::RequestTokenError::ServerResponse(resp) => {
                    OidcError::Denied(format!("token refresh rejected: {resp}"))
                }
                other => OidcError::Provider(format!("token refresh transport error: {other}")),
            })?;
        Ok(Some(tokens_from(&resp, Some(refresh))))
    }
}

fn tokens_from(resp: &TokenResp, previous_refresh: Option<String>) -> OidcTokens {
    let ttl = resp
        .expires_in()
        .and_then(|d| i64::try_from(d.as_secs()).ok())
        .unwrap_or(DEFAULT_TOKEN_TTL_SECS);
    OidcTokens {
        access_token: resp.access_token().secret().clone(),
        refresh_token: resp
            .refresh_token()
            .map(|r| r.secret().clone())
            .or(previous_refresh),
        expires_at: Utc::now().timestamp() + ttl,
    }
}

/// Query of the provider callback.
#[derive(Debug, Default, Deserialize)]
pub(crate) struct CallbackQuery {
    code: Option<String>,
    state: Option<String>,
    error: Option<String>,
    error_description: Option<String>,
}

/// Reads groups from a claim that is either an array or a `|`/`,` separated string.
pub(crate) fn extract_groups(
    claims: &BTreeMap<String, serde_json::Value>,
    name: &str,
) -> Option<Vec<String>> {
    let groups: Vec<String> = match claims.get(name)? {
        serde_json::Value::Array(items) => items
            .iter()
            .filter_map(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(ToString::to_string)
            .collect(),
        serde_json::Value::String(raw) => raw
            .split(['|', ','])
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(ToString::to_string)
            .collect(),
        _ => return None,
    };
    Some(groups)
}

/// Only same-origin relative paths are allowed as post-login targets (no open redirects).
pub(crate) fn sanitize_return_to(raw: Option<&str>) -> String {
    match raw.map(str::trim) {
        Some(p)
            if p.starts_with('/')
                && !p.starts_with("//")
                && !p.starts_with("/\\")
                && !p.contains(['\r', '\n']) =>
        {
            p.to_string()
        }
        _ => "/".to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn return_to_is_sanitized() {
        assert_eq!(sanitize_return_to(Some("/servers/1?x=2")), "/servers/1?x=2");
        assert_eq!(sanitize_return_to(Some("//evil.test")), "/");
        assert_eq!(sanitize_return_to(Some("/\\evil.test")), "/");
        assert_eq!(sanitize_return_to(Some("https://evil.test")), "/");
        assert_eq!(sanitize_return_to(None), "/");
    }

    #[test]
    fn groups_from_array_or_string() {
        let mut claims = BTreeMap::new();
        claims.insert("groups".into(), serde_json::json!(["a", " b ", ""]));
        assert_eq!(extract_groups(&claims, "groups").unwrap(), vec!["a", "b"]);
        claims.insert("groups".into(), serde_json::json!("x|y,z"));
        assert_eq!(
            extract_groups(&claims, "groups").unwrap(),
            vec!["x", "y", "z"]
        );
        assert!(extract_groups(&claims, "missing").is_none());
    }
}
