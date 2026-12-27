//! Authentication for Kronos applications.
//!
//! | Method         | Use case                                             | Session          |
//! |----------------|------------------------------------------------------|------------------|
//! | `oidc`         | Login via Authentik (or any OIDC provider)           | encrypted cookie |
//! | `forward_auth` | App behind the Authentik proxy outpost (`X-authentik-*`) | per request  |
//! | `local`        | Built-in accounts (no `IdP` / break-glass)             | encrypted cookie |
//! | API tokens     | Scripts/CLI via `Authorization: Bearer` (app-provided store) | per request |
//! | `dev`          | Local development only                               | –                |
//!
//! ```no_run
//! # fn f(cfg: kronos_auth::AuthConfig, server: kronos_http::ServerConfig, api: axum::Router) -> anyhow::Result<()> {
//! let auth = kronos_auth::Auth::builder(cfg, &server).build()?;
//! let app = auth.install(api); // adds /api/v1/auth/* and the authentication middleware
//! # Ok(()) }
//! ```
//!
//! Handlers then take [`Principal`] (401 if anonymous), `Option<Principal>` or [`Admin`].

mod config;
mod forward_auth;
mod local;
mod oidc;
mod principal;
mod routes;
mod session;
mod tokens;

use std::collections::BTreeSet;
use std::net::{IpAddr, SocketAddr};
use std::sync::Arc;

use axum::RequestExt as _;
use axum::Router;
use axum::extract::{ConnectInfo, Request, State};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use axum_extra::extract::CookieJar;
use chrono::Utc;
use http::header::AUTHORIZATION;
use kronos_http::{ApiError, ServerConfig};
use url::Url;

pub use config::{
    AuthConfig, DevConfig, ForwardAuthConfig, ForwardAuthHeaders, LocalConfig, LocalUserConfig,
    MIN_SECRET_LEN, OidcConfig, SessionConfig,
};
pub use local::{LocalUser, StaticUserStore, UserStore, hash_password, verify_password};
pub use oidc::OidcError;
pub use principal::{Admin, AuthMethod, Principal, roles_for};
pub use session::{OidcTokens, Session, SessionCodec, SessionError};
pub use tokens::{ApiTokenIdentity, ApiTokenVerifier, generate_api_token, hash_api_token};

use crate::forward_auth::ForwardAuth;
use crate::local::LocalAuth;
use crate::oidc::Oidc;

/// The user's OIDC access token (request extension, present when `auth.oidc.keep_tokens`).
#[derive(Debug, Clone)]
pub struct OidcAccessToken(pub String);

/// What the identity provider says about a person now, after the sign-in.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Standing {
    /// Nothing newer than the sign-in is known; what the session or token says counts.
    Unknown,
    /// Deactivated, deleted, or without access to this application.
    Gone,
    Member {
        groups: Vec<String>,
    },
}

/// Resolves application-defined fine-grained permissions for an authenticated [`Principal`].
#[async_trait::async_trait]
pub trait PermissionResolver: Send + Sync {
    /// Asked for sessions and API tokens, which carry the groups of the day they were made.
    /// `signed_in_at` (unix seconds) is the sign-in of a session.
    async fn standing(&self, _principal: &Principal, _signed_in_at: Option<i64>) -> Standing {
        Standing::Unknown
    }

    async fn resolve_permissions(&self, principal: &Principal) -> anyhow::Result<BTreeSet<String>>;
}

/// Builder for [`Auth`].
pub struct AuthBuilder {
    cfg: AuthConfig,
    public_url: Option<Url>,
    user_store: Option<Arc<dyn UserStore>>,
    token_verifier: Option<Arc<dyn ApiTokenVerifier>>,
    permission_resolver: Option<Arc<dyn PermissionResolver>>,
}

impl std::fmt::Debug for AuthBuilder {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("AuthBuilder").finish_non_exhaustive()
    }
}

impl AuthBuilder {
    /// Replaces the static `auth.local.users` with an application store (e.g. a DB table).
    #[must_use]
    pub fn user_store(mut self, store: Arc<dyn UserStore>) -> Self {
        self.user_store = Some(store);
        self
    }

    /// Enables `Authorization: Bearer` API tokens checked by `verifier`.
    #[must_use]
    pub fn api_tokens(mut self, verifier: Arc<dyn ApiTokenVerifier>) -> Self {
        self.token_verifier = Some(verifier);
        self
    }

    /// Attaches a fine-grained permission resolver (such as `kronos_rbac::RbacService`).
    #[must_use]
    pub fn permission_resolver(mut self, resolver: Arc<dyn PermissionResolver>) -> Self {
        self.permission_resolver = Some(resolver);
        self
    }

    pub fn build(self) -> anyhow::Result<Auth> {
        let cfg = self.cfg;
        let codec = if cfg.uses_sessions() {
            Some(SessionCodec::new(&cfg.session).map_err(|_| {
                anyhow::anyhow!("auth.session.secret is required when oidc or local is enabled")
            })?)
        } else {
            None
        };
        let oidc = if cfg.oidc.enabled {
            Some(Oidc::new(cfg.oidc.clone(), self.public_url.as_ref())?)
        } else {
            None
        };
        let forward = cfg
            .forward_auth
            .enabled
            .then(|| ForwardAuth::new(cfg.forward_auth.clone()));
        let local = cfg
            .local
            .enabled
            .then(|| LocalAuth::new(&cfg.local, self.user_store));
        let dev = cfg.dev.enabled.then(|| {
            tracing::warn!("auth.dev is enabled: every request is authenticated as '{}'. NEVER use this in production", cfg.dev.username);
            Principal::new(
                format!("dev:{}", cfg.dev.username),
                cfg.dev.username.clone(),
                cfg.dev.groups.clone(),
                AuthMethod::Dev,
                &cfg.roles,
            )
        });

        Ok(Auth {
            inner: Arc::new(Inner {
                cfg,
                codec,
                oidc,
                forward,
                local,
                tokens: self.token_verifier,
                permission_resolver: self.permission_resolver,
                dev,
            }),
        })
    }
}

/// The authenticator. Cheap to clone.
#[derive(Clone)]
pub struct Auth {
    inner: Arc<Inner>,
}

struct Inner {
    cfg: AuthConfig,
    codec: Option<SessionCodec>,
    oidc: Option<Oidc>,
    forward: Option<ForwardAuth>,
    local: Option<LocalAuth>,
    tokens: Option<Arc<dyn ApiTokenVerifier>>,
    permission_resolver: Option<Arc<dyn PermissionResolver>>,
    dev: Option<Principal>,
}

impl std::fmt::Debug for Auth {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Auth")
            .field("oidc", &self.inner.oidc.is_some())
            .field("forward_auth", &self.inner.forward.is_some())
            .field("local", &self.inner.local.is_some())
            .field("api_tokens", &self.inner.tokens.is_some())
            .field("dev", &self.inner.dev.is_some())
            .finish()
    }
}

impl Auth {
    pub fn builder(cfg: AuthConfig, server: &ServerConfig) -> AuthBuilder {
        AuthBuilder {
            cfg,
            public_url: server.public_url.clone(),
            user_store: None,
            token_verifier: None,
            permission_resolver: None,
        }
    }

    pub fn config(&self) -> &AuthConfig {
        &self.inner.cfg
    }

    /// Merges the `/api/v1/auth/*` routes into `router` and wraps everything with the
    /// authentication middleware. Call this last, before handing the router to the server.
    pub fn install(&self, router: Router) -> Router {
        router
            .merge(routes::router(self.clone()))
            .layer(axum::middleware::from_fn_with_state(
                self.clone(),
                authenticate,
            ))
    }

    /// Wraps `router` with the authentication middleware only (no `/api/v1/auth/*` routes), for
    /// secondary services such as a stream proxy that share the session of the main app.
    pub fn layer(&self, router: Router) -> Router {
        router.layer(axum::middleware::from_fn_with_state(
            self.clone(),
            authenticate,
        ))
    }

    /// Resolves the principal for a request outside the middleware (e.g. inside a reverse
    /// proxy handler). Same order as the middleware; session renewals are not written back.
    pub async fn authenticate(
        &self,
        headers: &http::HeaderMap,
        peer: Option<IpAddr>,
    ) -> Result<Option<Principal>, ApiError> {
        let jar = CookieJar::from_headers(headers);
        let mut discard = None;
        let Some(mut found) = resolve(self, headers, peer, &jar, &mut discard).await? else {
            return Ok(None);
        };
        if !still_welcome(self, &mut found).await {
            return Ok(None);
        }
        apply_permissions(self, &mut found.principal, found.scopes).await?;
        Ok(Some(found.principal))
    }

    /// Whether `name` is a cookie owned by kronos-auth (session chunks, OIDC transaction).
    /// Works even when sessions are disabled (e.g. forward auth only), so a proxy never leaks a
    /// stale session cookie upstream.
    pub fn is_auth_cookie(&self, name: &str) -> bool {
        session::is_session_cookie(&session::cookie_name_for(&self.inner.cfg.session), name)
    }

    /// Request headers that carry identity (forward-auth headers and shared secret). A reverse
    /// proxy must strip these before forwarding upstream.
    pub fn identity_headers(&self) -> Vec<String> {
        let f = &self.inner.cfg.forward_auth;
        let h = &f.headers;
        let mut out: Vec<String> = [
            &h.uid,
            &h.username,
            &h.name,
            &h.email,
            &h.groups,
            &f.shared_secret_header,
        ]
        .into_iter()
        .map(|s| s.to_ascii_lowercase())
        .collect();
        out.push("authorization".to_string());
        out
    }

    /// Issues a session cookie for `principal` (e.g. after an app-specific login flow).
    pub fn sign_in(
        &self,
        jar: CookieJar,
        principal: Principal,
        tokens: Option<OidcTokens>,
    ) -> Result<CookieJar, ApiError> {
        let codec = self
            .inner
            .codec
            .as_ref()
            .ok_or_else(|| ApiError::internal(anyhow::anyhow!("sessions are not enabled")))?;
        let session = codec.new_session(principal, tokens);
        codec.write(jar, &session).map_err(ApiError::internal)
    }

    fn role_map(&self) -> &std::collections::BTreeMap<String, Vec<String>> {
        &self.inner.cfg.roles
    }
}

/// Resolves the principal for every request and stores it in the request extensions.
async fn authenticate(State(auth): State<Auth>, mut req: Request, next: Next) -> Response {
    let jar = CookieJar::from_headers(req.headers());
    let mut jar_out: Option<CookieJar> = None;

    let peer = req
        .extract_parts::<ConnectInfo<SocketAddr>>()
        .await
        .ok()
        .map(|ci| ci.0.ip());
    let resolved = resolve(&auth, req.headers(), peer, &jar, &mut jar_out).await;
    match resolved {
        Ok(Some(mut found)) => {
            // Someone who lost access counts as signed out, so the sign-in page still works.
            if still_welcome(&auth, &mut found).await {
                if let Err(err) = apply_permissions(&auth, &mut found.principal, found.scopes).await
                {
                    return err.into_response();
                }
                if let Some(token) = found.access_token {
                    req.extensions_mut().insert(OidcAccessToken(token));
                }
                req.extensions_mut().insert(found.principal);
            }
        }
        Ok(None) => {}
        Err(err) => return err.into_response(),
    }

    let resp = next.run(req).await;
    match jar_out {
        Some(jar) => (jar, resp).into_response(),
        None => resp,
    }
}

/// Who a request comes from, before permissions are resolved.
struct Resolved {
    principal: Principal,
    access_token: Option<String>,
    /// Limits of an API token.
    scopes: Option<Vec<String>>,
    /// Sign-in of a session, unix seconds.
    signed_in_at: Option<i64>,
}

impl Resolved {
    fn new(principal: Principal) -> Self {
        Self {
            principal,
            access_token: None,
            scopes: None,
            signed_in_at: None,
        }
    }
}

/// Brings the groups of a session or API token up to date; `false` when the person lost access.
async fn still_welcome(auth: &Auth, found: &mut Resolved) -> bool {
    let principal = &mut found.principal;
    let Some(resolver) = &auth.inner.permission_resolver else {
        return true;
    };
    if !matches!(principal.method, AuthMethod::Oidc | AuthMethod::ApiToken) {
        return true;
    }
    match resolver.standing(principal, found.signed_in_at).await {
        Standing::Unknown => true,
        Standing::Gone => {
            tracing::info!(username = %principal.username, "access has ended at the identity provider");
            false
        }
        Standing::Member { groups } => {
            if groups != principal.groups {
                principal.roles = roles_for(&groups, auth.role_map());
                principal.groups = groups;
            }
            true
        }
    }
}

async fn apply_permissions(
    auth: &Auth,
    principal: &mut Principal,
    token_scopes: Option<Vec<String>>,
) -> Result<(), ApiError> {
    if let Some(resolver) = &auth.inner.permission_resolver {
        let perms = resolver
            .resolve_permissions(principal)
            .await
            .map_err(ApiError::internal)?;
        principal.permissions.extend(perms);
    }
    if let Some(allowed) = token_scopes {
        let allowed_set: BTreeSet<String> = allowed.into_iter().collect();
        if principal.permissions.contains("*") {
            principal.permissions.clone_from(&allowed_set);
        } else {
            principal.permissions.retain(|p| allowed_set.contains(p));
        }
        if !principal.has_permission("*") && !principal.has_permission("rbac.manage") {
            principal.roles.remove("admin");
        }
        principal.token_scopes = Some(allowed_set);
    } else if principal.has_permission("*") || principal.has_permission("rbac.manage") {
        principal.roles.insert("admin".to_string());
    }
    Ok(())
}

async fn resolve(
    auth: &Auth,
    headers: &http::HeaderMap,
    peer: Option<IpAddr>,
    jar: &CookieJar,
    jar_out: &mut Option<CookieJar>,
) -> Result<Option<Resolved>, ApiError> {
    let inner = &auth.inner;

    // 1. Session cookie (oidc / local)
    if let Some(codec) = &inner.codec
        && let Some(mut session) = codec.read(jar)
    {
        let mut dirty = codec.needs_renewal(&session);
        if let (Some(oidc), Some(tokens)) = (&inner.oidc, &session.tokens) {
            match oidc.refresh_if_needed(tokens).await {
                Ok(Some(refreshed)) => {
                    session.tokens = Some(refreshed.tokens);
                    if let Some(groups) = refreshed.groups {
                        session.principal.groups = groups;
                        session.principal.roles =
                            roles_for(&session.principal.groups, auth.role_map());
                    }
                    dirty = true;
                }
                Ok(None) => {}
                Err(OidcError::Provider(err)) => {
                    tracing::warn!(
                        error = %err,
                        "OIDC provider unavailable during token refresh; keeping session"
                    );
                    let token = (tokens.expires_at > Utc::now().timestamp())
                        .then(|| tokens.access_token.clone());
                    if dirty {
                        session = codec.renew(session);
                        if let Ok(j) = codec.write(jar.clone(), &session) {
                            *jar_out = Some(j);
                        }
                    }
                    return Ok(Some(Resolved {
                        access_token: token,
                        signed_in_at: Some(session.issued_at),
                        ..Resolved::new(session.principal)
                    }));
                }
                Err(err) => {
                    tracing::info!(error = %err, "OIDC token refresh failed; ending session");
                    *jar_out = Some(codec.clear(jar.clone()));
                    return Ok(None);
                }
            }
        }
        if dirty {
            session = codec.renew(session);
            match codec.write(jar.clone(), &session) {
                Ok(j) => *jar_out = Some(j),
                Err(err) => tracing::warn!(error = %err, "failed to renew session cookie"),
            }
        }
        return Ok(Some(Resolved {
            access_token: session.tokens.map(|t| t.access_token),
            signed_in_at: Some(session.issued_at),
            ..Resolved::new(session.principal)
        }));
    }

    // 2. API token
    if let Some(verifier) = &inner.tokens
        && let Some(token) = headers
            .get(AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer "))
    {
        let identity = verifier
            .verify(token.trim())
            .await
            .map_err(ApiError::internal)?
            .ok_or_else(|| ApiError::unauthorized("invalid or expired API token"))?;
        let mut principal = Principal::new(
            identity.subject,
            identity.username,
            identity.groups,
            AuthMethod::ApiToken,
            auth.role_map(),
        );
        principal.display_name = identity.display_name;
        return Ok(Some(Resolved {
            scopes: identity.scopes,
            ..Resolved::new(principal)
        }));
    }

    // 3. Forward auth (fail-closed: missing peer address = untrusted)
    if let Some(forward) = &inner.forward {
        let peer = peer.unwrap_or(IpAddr::from([0, 0, 0, 0]));
        if let Some(principal) = forward.authenticate(peer, headers, auth.role_map())? {
            return Ok(Some(Resolved::new(principal)));
        }
    }

    // 4. Dev
    Ok(inner.dev.clone().map(Resolved::new))
}
