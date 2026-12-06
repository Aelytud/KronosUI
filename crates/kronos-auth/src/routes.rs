//! Standard auth endpoints (identical in every Kronos app):
//!
//! | Method | Path                          | Purpose                                         |
//! |--------|-------------------------------|-------------------------------------------------|
//! | GET    | `/api/v1/auth/config`         | enabled methods for the login page              |
//! | GET    | `/api/v1/auth/me`             | current principal (401 if anonymous)            |
//! | POST   | `/api/v1/auth/login`          | local login `{username, password}`              |
//! | POST   | `/api/v1/auth/logout`         | ends the session, returns `{redirectUrl}`       |
//! | GET    | `/api/v1/auth/oidc/login`     | redirect to the IdP (`?return_to=/path`)        |
//! | GET    | `/api/v1/auth/oidc/callback`  | IdP callback → redirect to `return_to`          |

use axum::Router;
use axum::extract::State;
use axum::response::{IntoResponse, Redirect, Response};
use axum::routing::{get, post};
use axum_extra::extract::CookieJar;
use kronos_http::{ApiError, ApiResult, ClientIp, Json, Query};
use serde::{Deserialize, Serialize};

use crate::oidc::{CallbackQuery, sanitize_return_to};
use crate::principal::{AuthMethod, Principal};
use crate::{Auth, LocalUser};

pub(crate) fn router(auth: Auth) -> Router {
    Router::new()
        .route("/api/v1/auth/config", get(config))
        .route("/api/v1/auth/me", get(me))
        .route("/api/v1/auth/login", post(login))
        .route("/api/v1/auth/logout", post(logout))
        .route("/api/v1/auth/oidc/login", get(oidc_login))
        .route("/api/v1/auth/oidc/callback", get(oidc_callback))
        .with_state(auth)
}

#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
enum MethodInfo {
    #[serde(rename_all = "camelCase")]
    Oidc {
        display_name: String,
        login_url: &'static str,
    },
    Local,
    ForwardAuth,
    Dev,
}

#[derive(Debug, Serialize)]
struct AuthInfo {
    methods: Vec<MethodInfo>,
}

async fn config(State(auth): State<Auth>) -> Json<AuthInfo> {
    let inner = &auth.inner;
    let mut methods = Vec::new();
    if let Some(oidc) = &inner.oidc {
        methods.push(MethodInfo::Oidc {
            display_name: oidc.display_name().to_string(),
            login_url: "/api/v1/auth/oidc/login",
        });
    }
    if inner.local.is_some() {
        methods.push(MethodInfo::Local);
    }
    if inner.forward.is_some() {
        methods.push(MethodInfo::ForwardAuth);
    }
    if inner.dev.is_some() {
        methods.push(MethodInfo::Dev);
    }
    Json(AuthInfo { methods })
}

async fn me(principal: Principal) -> Json<Principal> {
    Json(principal)
}

#[derive(Deserialize)]
struct LoginBody {
    username: String,
    password: String,
}

impl std::fmt::Debug for LoginBody {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("LoginBody")
            .field("username", &self.username)
            .finish_non_exhaustive()
    }
}

async fn login(
    State(auth): State<Auth>,
    ClientIp(ip): ClientIp,
    jar: CookieJar,
    Json(body): Json<LoginBody>,
) -> ApiResult<(CookieJar, Json<Principal>)> {
    let local = auth
        .inner
        .local
        .as_ref()
        .ok_or_else(|| ApiError::not_found("local login is disabled"))?;
    let user = local
        .login(ip, &body.username, &body.password)
        .await?
        .ok_or_else(|| {
            tracing::info!(%ip, username = %body.username, "local login failed");
            ApiError::new(http::StatusCode::UNAUTHORIZED, "invalid_credentials")
                .detail("invalid username or password")
        })?;
    let principal = principal_from_local(&auth, user);
    tracing::info!(username = %principal.username, "local login succeeded");
    let jar = auth.sign_in(jar, principal.clone(), None)?;
    Ok((jar, Json(principal)))
}

fn principal_from_local(auth: &Auth, user: LocalUser) -> Principal {
    let mut p = Principal::new(
        format!("local:{}", user.username.to_ascii_lowercase()),
        user.username,
        user.groups,
        AuthMethod::Local,
        auth.role_map(),
    );
    p.display_name = user.display_name;
    p.email = user.email;
    p
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct LogoutResponse {
    /// Where the browser should navigate next (`IdP` / outpost sign-out), if anywhere.
    redirect_url: Option<String>,
}

async fn logout(
    State(auth): State<Auth>,
    principal: Option<Principal>,
    jar: CookieJar,
) -> (CookieJar, Json<LogoutResponse>) {
    let jar = match &auth.inner.codec {
        Some(codec) => codec.clear(jar),
        None => jar,
    };
    let redirect_url = match principal.map(|p| p.method) {
        Some(AuthMethod::Oidc) => auth
            .inner
            .oidc
            .as_ref()
            .and_then(|o| o.end_session_url())
            .map(ToString::to_string),
        Some(AuthMethod::ForwardAuth) => auth.inner.cfg.forward_auth.sign_out_url.clone(),
        _ => None,
    };
    (jar, Json(LogoutResponse { redirect_url }))
}

#[derive(Debug, Deserialize)]
struct LoginQuery {
    return_to: Option<String>,
}

async fn oidc_login(
    State(auth): State<Auth>,
    jar: CookieJar,
    Query(q): Query<LoginQuery>,
) -> Response {
    let (Some(oidc), Some(codec)) = (&auth.inner.oidc, &auth.inner.codec) else {
        return ApiError::not_found("OIDC login is disabled").into_response();
    };
    let return_to = sanitize_return_to(q.return_to.as_deref());
    match oidc.begin(codec, jar, &return_to).await {
        Ok((jar, url)) => (jar, Redirect::to(url.as_str())).into_response(),
        Err(err) => {
            tracing::error!(error = %err, "OIDC login could not be started");
            Redirect::to(&format!("/login?error={}", err.code())).into_response()
        }
    }
}

async fn oidc_callback(
    State(auth): State<Auth>,
    jar: CookieJar,
    Query(q): Query<CallbackQuery>,
) -> Response {
    let (Some(oidc), Some(codec)) = (&auth.inner.oidc, &auth.inner.codec) else {
        return ApiError::not_found("OIDC login is disabled").into_response();
    };
    let (jar, result) = oidc.complete(codec, jar, q, auth.role_map()).await;
    match result {
        Ok(done) => {
            tracing::info!(username = %done.principal.username, "OIDC login succeeded");
            let session = codec.new_session(done.principal, done.tokens);
            match codec.write(jar.clone(), &session) {
                Ok(jar) => (jar, Redirect::to(&done.return_to)).into_response(),
                Err(err) => {
                    tracing::error!(error = %err, "failed to write session cookie");
                    (jar, Redirect::to("/login?error=session")).into_response()
                }
            }
        }
        Err(err) => {
            tracing::warn!(error = %err, "OIDC login failed");
            (jar, Redirect::to(&format!("/login?error={}", err.code()))).into_response()
        }
    }
}
