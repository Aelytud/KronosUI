//! `OpenID` Connect Authorization Code flow with PKCE (`openidconnect` crate).
//!
//! The provider metadata is discovered lazily (first login) so the app starts even when the `IdP`
//! is temporarily unreachable. State, nonce and PKCE verifier travel in a short-lived encrypted
//! transaction cookie.

use std::collections::{BTreeMap, HashMap};
use std::sync::Mutex;
use std::time::{Duration, Instant};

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
use sha2::{Digest, Sha256};
use subtle::ConstantTimeEq;
use tokio::sync::{OnceCell, watch};
use url::Url;

use crate::config::OidcConfig;
use crate::principal::{AuthMethod, Principal};
use crate::session::{OidcTokens, Purpose, SessionCodec};

const TX_TTL_SECS: i64 = 600;
const DEFAULT_TOKEN_TTL_SECS: i64 = 300;
/// Refresh access tokens this long before they expire.
const REFRESH_SKEW_SECS: i64 = 60;
const REFRESH_CACHE_TTL: Duration = Duration::from_secs(30);
const REFRESH_CACHE_MAX_ENTRIES: usize = 512;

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

/// Successful single-flight token refresh output.
#[derive(Debug, Clone)]
pub(crate) struct Refreshed {
    pub tokens: OidcTokens,
    pub groups: Option<Vec<String>>,
}

#[derive(Debug, Clone)]
enum RefreshFailure {
    Provider(String),
    Denied(String),
    Verification(String),
}

impl RefreshFailure {
    fn from_oidc(err: &OidcError) -> Self {
        match err {
            OidcError::Provider(msg) => Self::Provider(msg.clone()),
            OidcError::Denied(msg) => Self::Denied(msg.clone()),
            OidcError::Verification(msg) => Self::Verification(msg.clone()),
            OidcError::Transaction => Self::Verification("transaction invalid".to_string()),
        }
    }

    fn into_oidc(self) -> OidcError {
        match self {
            Self::Provider(msg) => OidcError::Provider(msg),
            Self::Denied(msg) => OidcError::Denied(msg),
            Self::Verification(msg) => OidcError::Verification(msg),
        }
    }
}

type RefreshResult = Result<Refreshed, RefreshFailure>;
type RefreshRx = watch::Receiver<Option<RefreshResult>>;
type RefreshTx = watch::Sender<Option<RefreshResult>>;

enum RefreshSlot {
    Follower(RefreshRx),
    Leader(RefreshTx),
}

struct RefreshCoordinator {
    in_flight: Mutex<HashMap<[u8; 32], RefreshRx>>,
    recent: Mutex<HashMap<[u8; 32], (Instant, Refreshed)>>,
}

impl RefreshCoordinator {
    fn new() -> Self {
        Self {
            in_flight: Mutex::new(HashMap::new()),
            recent: Mutex::new(HashMap::new()),
        }
    }

    fn get_recent(&self, key: &[u8; 32]) -> Option<Refreshed> {
        let now = Instant::now();
        let mut recent = self
            .recent
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        recent.retain(|_, (at, _)| now.saturating_duration_since(*at) < REFRESH_CACHE_TTL);
        recent.get(key).map(|(_, v)| v.clone())
    }

    fn acquire(&self, key: [u8; 32]) -> RefreshSlot {
        let mut in_flight = self
            .in_flight
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        if let Some(rx) = in_flight.get(&key) {
            return RefreshSlot::Follower(rx.clone());
        }
        let (tx, rx) = watch::channel(None);
        in_flight.insert(key, rx);
        RefreshSlot::Leader(tx)
    }

    fn complete(&self, key: &[u8; 32], result: &RefreshResult) {
        if let Ok(ref refreshed) = *result {
            let now = Instant::now();
            let mut recent = self
                .recent
                .lock()
                .unwrap_or_else(std::sync::PoisonError::into_inner);
            recent.retain(|_, (at, _)| now.saturating_duration_since(*at) < REFRESH_CACHE_TTL);
            while recent.len() >= REFRESH_CACHE_MAX_ENTRIES {
                let oldest = recent
                    .iter()
                    .min_by_key(|(_, (at, _))| *at)
                    .map(|(k, _)| *k);
                if let Some(evict_key) = oldest {
                    recent.remove(&evict_key);
                } else {
                    break;
                }
            }
            recent.insert(*key, (now, refreshed.clone()));
        }
        let mut in_flight = self
            .in_flight
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        in_flight.remove(key);
    }

    fn remove_in_flight(&self, key: &[u8; 32]) {
        let mut in_flight = self
            .in_flight
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        in_flight.remove(key);
    }
}

struct InFlightGuard<'a> {
    coord: &'a RefreshCoordinator,
    key: [u8; 32],
    tx: Option<RefreshTx>,
}

impl InFlightGuard<'_> {
    fn finish(mut self, result: RefreshResult) {
        self.coord.complete(&self.key, &result);
        if let Some(tx) = self.tx.take() {
            let _ = tx.send(Some(result));
        }
    }
}

impl Drop for InFlightGuard<'_> {
    fn drop(&mut self) {
        if let Some(tx) = self.tx.take() {
            self.coord.remove_in_flight(&self.key);
            let _ = tx.send(Some(Err(RefreshFailure::Provider(
                "token refresh cancelled".to_string(),
            ))));
        }
    }
}

pub(crate) struct Oidc {
    cfg: OidcConfig,
    issuer: IssuerUrl,
    redirect: RedirectUrl,
    http: openidconnect::reqwest::Client,
    client: OnceCell<OidcClient>,
    refresh: RefreshCoordinator,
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
            .timeout(Duration::from_secs(10))
            .build()?;
        Ok(Self {
            cfg,
            issuer,
            redirect,
            http,
            client: OnceCell::new(),
            refresh: RefreshCoordinator::new(),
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
        principal.locale = claims
            .locale()
            .map(|l| l.as_ref().to_string())
            .filter(|l| !l.is_empty());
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

    /// Refreshes `tokens` if they expire within the skew, coalescing concurrent refreshes per token.
    /// `Ok(None)` means the current access token is still valid.
    pub(crate) async fn refresh_if_needed(
        &self,
        tokens: &OidcTokens,
    ) -> Result<Option<Refreshed>, OidcError> {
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

        let key: [u8; 32] = Sha256::digest(refresh.as_bytes()).into();
        if let Some(cached) = self.refresh.get_recent(&key) {
            return Ok(Some(cached));
        }

        match self.refresh.acquire(key) {
            RefreshSlot::Follower(mut rx) => loop {
                if let Some(result) = rx.borrow().clone() {
                    return result.map(Some).map_err(RefreshFailure::into_oidc);
                }
                if rx.changed().await.is_err() {
                    return Err(OidcError::Provider(
                        "token refresh waiter channel closed".to_string(),
                    ));
                }
            },
            RefreshSlot::Leader(tx) => {
                let guard = InFlightGuard {
                    coord: &self.refresh,
                    key,
                    tx: Some(tx),
                };
                let outcome = self
                    .execute_refresh(&refresh)
                    .await
                    .map_err(|err| RefreshFailure::from_oidc(&err));
                guard.finish(outcome.clone());
                outcome.map(Some).map_err(RefreshFailure::into_oidc)
            }
        }
    }

    async fn execute_refresh(&self, refresh: &str) -> Result<Refreshed, OidcError> {
        let client = self.client().await?;
        let resp = client
            .exchange_refresh_token(&RefreshToken::new(refresh.to_string()))
            .map_err(|e| OidcError::Provider(e.to_string()))?
            .request_async(&self.http)
            .await
            .map_err(|err| match err {
                openidconnect::RequestTokenError::ServerResponse(resp) => {
                    OidcError::Denied(format!("token refresh rejected: {resp}"))
                }
                other => OidcError::Provider(format!("token refresh transport error: {other}")),
            })?;

        let mut groups = None;
        let mut expected_sub = None;
        if let Some(id_token) = resp.id_token() {
            match id_token.claims(&client.id_token_verifier(), |_: Option<&Nonce>| Ok(())) {
                Ok(claims) => {
                    expected_sub = Some(claims.subject().clone());
                    groups = extract_groups(&claims.additional_claims().0, &self.cfg.groups_claim);
                }
                Err(err) => {
                    tracing::warn!(error = %err, "refreshed ID token verification failed; continuing");
                }
            }
        }

        if groups.is_none()
            && let Ok(req) = client.user_info(resp.access_token().clone(), expected_sub)
        {
            match req
                .request_async::<ExtraClaims, _, CoreGenderClaim>(&self.http)
                .await
            {
                Ok(info) => {
                    groups = extract_groups(&info.additional_claims().0, &self.cfg.groups_claim);
                }
                Err(err) => {
                    tracing::debug!(error = %err, "OIDC userinfo refresh failed; keeping existing groups");
                }
            }
        }

        Ok(Refreshed {
            tokens: tokens_from(&resp, Some(refresh.to_string())),
            groups,
        })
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
                // Browsers drop tabs and line breaks: "/\t/host" would become "//host".
                && !p.contains(|c: char| c.is_control()) =>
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
        assert_eq!(sanitize_return_to(Some("/\t/evil.test")), "/");
        assert_eq!(sanitize_return_to(Some("/\n/evil.test")), "/");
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

    #[tokio::test]
    async fn refresh_coalesces_concurrent_requests_and_updates_groups() {
        use std::sync::Arc;
        use std::sync::atomic::{AtomicUsize, Ordering};

        use axum::Router;
        use axum::routing::{get, post};

        let token_calls = Arc::new(AtomicUsize::new(0));
        let token_calls_ref = Arc::clone(&token_calls);

        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let issuer = format!("http://{addr}/");

        let issuer_meta = issuer.clone();
        let app = Router::new()
            .route(
                "/.well-known/openid-configuration",
                get(move || {
                    let iss = issuer_meta.clone();
                    async move {
                        axum::Json(serde_json::json!({
                            "issuer": iss,
                            "authorization_endpoint": format!("{iss}authorize"),
                            "token_endpoint": format!("{iss}token"),
                            "userinfo_endpoint": format!("{iss}userinfo"),
                            "jwks_uri": format!("{iss}jwks"),
                            "response_types_supported": ["code"],
                            "subject_types_supported": ["public"],
                            "id_token_signing_alg_values_supported": ["RS256"]
                        }))
                    }
                }),
            )
            .route(
                "/jwks",
                get(|| async { axum::Json(serde_json::json!({ "keys": [] })) }),
            )
            .route(
                "/token",
                post(move || {
                    let calls = Arc::clone(&token_calls_ref);
                    async move {
                        calls.fetch_add(1, Ordering::SeqCst);
                        tokio::time::sleep(Duration::from_millis(40)).await;
                        axum::Json(serde_json::json!({
                            "access_token": "fresh-access",
                            "token_type": "Bearer",
                            "expires_in": 600,
                            "refresh_token": "rotated-refresh"
                        }))
                    }
                }),
            )
            .route(
                "/userinfo",
                get(|| async {
                    axum::Json(serde_json::json!({
                        "sub": "u1",
                        "groups": ["users", "grp-autoland-admin"]
                    }))
                }),
            );

        let server = tokio::spawn(async move {
            let _ = axum::serve(listener, app).await;
        });

        let cfg = OidcConfig {
            enabled: true,
            issuer_url: Some(Url::parse(&issuer).unwrap()),
            client_id: "autoland".to_string(),
            client_secret: Some("secret".to_string()),
            redirect_url: Some(Url::parse("https://autoland.example.com/callback").unwrap()),
            ..OidcConfig::default()
        };
        let oidc = Arc::new(Oidc::new(cfg, None).unwrap());

        let stale_tokens = OidcTokens {
            access_token: "stale-access".to_string(),
            refresh_token: Some("initial-refresh".to_string()),
            expires_at: Utc::now().timestamp() - 10,
        };

        let mut set = tokio::task::JoinSet::new();
        for _ in 0..5 {
            let oidc = Arc::clone(&oidc);
            let t = stale_tokens.clone();
            set.spawn(async move { oidc.refresh_if_needed(&t).await.unwrap().unwrap() });
        }

        while let Some(joined) = set.join_next().await {
            let refreshed = joined.unwrap();
            assert_eq!(refreshed.tokens.access_token, "fresh-access");
            assert_eq!(
                refreshed.tokens.refresh_token.as_deref(),
                Some("rotated-refresh")
            );
            assert_eq!(
                refreshed.groups.as_deref(),
                Some(&["users".to_string(), "grp-autoland-admin".to_string()][..])
            );
        }
        assert_eq!(token_calls.load(Ordering::SeqCst), 1);

        // Straggler request with the same stale refresh token hits the 30s recent cache.
        let cached = oidc
            .refresh_if_needed(&stale_tokens)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(cached.tokens.access_token, "fresh-access");
        assert_eq!(token_calls.load(Ordering::SeqCst), 1);

        server.abort();
    }
}
