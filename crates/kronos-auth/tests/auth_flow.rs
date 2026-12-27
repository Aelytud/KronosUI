#![allow(clippy::unwrap_used)] // test helpers

use std::net::SocketAddr;
use std::sync::Arc;

use async_trait::async_trait;
use axum::Router;
use axum::body::Body;
use axum::extract::connect_info::MockConnectInfo;
use axum::routing::get;
use http::{Request, StatusCode, header};
use http_body_util::BodyExt;
use kronos_auth::{
    Admin, ApiTokenIdentity, ApiTokenVerifier, Auth, AuthConfig, LocalConfig, LocalUserConfig,
    Principal, hash_api_token, hash_password,
};
use kronos_http::{Server, ServerConfig};
use tower::ServiceExt;

const SECRET: &str = "test-secret-test-secret-test-secret";

fn server_cfg() -> ServerConfig {
    ServerConfig {
        public_url: Some("https://app.example.com".parse().unwrap()),
        ..ServerConfig::default()
    }
}

fn api() -> Router {
    Router::new()
        .route(
            "/api/v1/whoami",
            get(|p: Principal| async move { p.username }),
        )
        .route(
            "/api/v1/admin",
            get(|Admin(p): Admin| async move { p.username }),
        )
}

fn app(auth_cfg: AuthConfig, peer: &str, tokens: Option<Arc<dyn ApiTokenVerifier>>) -> Router {
    let server = server_cfg();
    let mut builder = Auth::builder(auth_cfg, &server);
    if let Some(t) = tokens {
        builder = builder.api_tokens(t);
    }
    let auth = builder.build().unwrap();
    Server::new(server)
        .app(auth.install(api()))
        .layer(MockConnectInfo(peer.parse::<SocketAddr>().unwrap()))
}

fn local_cfg() -> AuthConfig {
    let mut cfg = AuthConfig::default();
    cfg.session.secret = Some(SECRET.into());
    cfg.roles.insert("admin".into(), vec!["admins".into()]);
    cfg.local = LocalConfig {
        enabled: true,
        users: vec![LocalUserConfig {
            username: "root".into(),
            password_hash: hash_password("hunter22").unwrap(),
            display_name: Some("Root".into()),
            email: None,
            groups: vec!["admins".into()],
        }],
        max_attempts_per_minute: 10,
    };
    cfg
}

async fn json(resp: axum::response::Response) -> serde_json::Value {
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&bytes).unwrap_or(serde_json::Value::Null)
}

fn cookies(resp: &axum::response::Response) -> String {
    resp.headers()
        .get_all(header::SET_COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .map(|v| v.split(';').next().unwrap_or_default().to_string())
        .filter(|kv| !kv.ends_with('='))
        .collect::<Vec<_>>()
        .join("; ")
}

#[tokio::test]
async fn local_login_me_and_logout() {
    let app = app(local_cfg(), "192.0.2.10:5000", None);

    // anonymous
    let resp = app
        .clone()
        .oneshot(Request::get("/api/v1/auth/me").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);

    // config lists local
    let resp = app
        .clone()
        .oneshot(
            Request::get("/api/v1/auth/config")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(json(resp).await["methods"][0]["kind"], "local");

    // wrong password
    let resp = app
        .clone()
        .oneshot(
            Request::post("/api/v1/auth/login")
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(r#"{"username":"root","password":"nope"}"#))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    assert_eq!(json(resp).await["code"], "invalid_credentials");

    // login
    let resp = app
        .clone()
        .oneshot(
            Request::post("/api/v1/auth/login")
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(r#"{"username":"root","password":"hunter22"}"#))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let set_cookie = resp.headers()[header::SET_COOKIE]
        .to_str()
        .unwrap()
        .to_string();
    assert!(set_cookie.starts_with("__Host-session="));
    assert!(
        set_cookie.contains("HttpOnly")
            && set_cookie.contains("Secure")
            && set_cookie.contains("SameSite=Lax")
    );
    let cookie = cookies(&resp);
    let me = json(resp).await;
    assert_eq!(me["subject"], "local:root");
    assert_eq!(me["roles"][0], "admin");
    assert_eq!(me["method"], "local");

    // authenticated requests
    let resp = app
        .clone()
        .oneshot(
            Request::get("/api/v1/admin")
                .header(header::COOKIE, &cookie)
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);

    // cross-site logout is blocked by the origin guard
    let resp = app
        .clone()
        .oneshot(
            Request::post("/api/v1/auth/logout")
                .header(header::COOKIE, &cookie)
                .header(header::ORIGIN, "https://evil.test")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);

    // same-origin logout clears the cookie
    let resp = app
        .oneshot(
            Request::post("/api/v1/auth/logout")
                .header(header::COOKIE, &cookie)
                .header(header::ORIGIN, "https://app.example.com")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    assert!(
        resp.headers()[header::SET_COOKIE]
            .to_str()
            .unwrap()
            .contains("Max-Age=0")
    );
}

fn forward_cfg() -> AuthConfig {
    let mut cfg = AuthConfig::default();
    cfg.roles
        .insert("admin".into(), vec!["authentik Admins".into()]);
    cfg.forward_auth.enabled = true;
    cfg.forward_auth.trusted_proxies = vec!["10.42.0.0/16".parse().unwrap()];
    cfg
}

fn outpost_request(path: &str) -> Request<Body> {
    Request::get(path)
        .header("x-authentik-uid", "abc")
        .header("x-authentik-username", "elia")
        .header("x-authentik-groups", "authentik Admins|users")
        .body(Body::empty())
        .unwrap()
}

#[tokio::test]
async fn forward_auth_trusted_and_untrusted() {
    let trusted = app(forward_cfg(), "10.42.3.4:1234", None);
    let resp = trusted
        .oneshot(outpost_request("/api/v1/admin"))
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);

    let untrusted = app(forward_cfg(), "203.0.113.7:1234", None);
    let resp = untrusted
        .clone()
        .oneshot(outpost_request("/api/v1/whoami"))
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);

    // logout returns the outpost sign-out URL
    let resp = app(forward_cfg(), "10.42.3.4:1234", None)
        .oneshot(
            Request::post("/api/v1/auth/logout")
                .header("x-authentik-uid", "abc")
                .header("x-authentik-username", "elia")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(
        json(resp).await["redirectUrl"],
        "/outpost.goauthentik.io/sign_out"
    );
}

struct Tokens(String);

#[async_trait]
impl ApiTokenVerifier for Tokens {
    async fn verify(&self, token: &str) -> anyhow::Result<Option<ApiTokenIdentity>> {
        Ok((hash_api_token(token) == self.0).then(|| ApiTokenIdentity {
            subject: "local:bot".into(),
            username: "bot".into(),
            display_name: None,
            groups: vec![],
            scopes: None,
        }))
    }
}

struct ScopedTokenVerifier {
    tokens: Vec<(String, ApiTokenIdentity)>,
}

#[async_trait]
impl ApiTokenVerifier for ScopedTokenVerifier {
    async fn verify(&self, token: &str) -> anyhow::Result<Option<ApiTokenIdentity>> {
        let hash = hash_api_token(token);
        Ok(self
            .tokens
            .iter()
            .find(|(h, _)| *h == hash)
            .map(|(_, id)| id.clone()))
    }
}

struct MockResolver;

#[async_trait]
impl kronos_auth::PermissionResolver for MockResolver {
    async fn resolve_permissions(
        &self,
        principal: &Principal,
    ) -> anyhow::Result<std::collections::BTreeSet<String>> {
        if principal.groups.iter().any(|g| g == "admins") {
            Ok(["*".to_string()].into_iter().collect())
        } else {
            Ok(["items.read".to_string(), "items.write".to_string()]
                .into_iter()
                .collect())
        }
    }
}

#[tokio::test]
async fn scoped_api_tokens_enforce_least_privilege_and_strip_admin() {
    let (admin_full_tok, admin_full_hash) = kronos_auth::generate_api_token();
    let (admin_scoped_tok, admin_scoped_hash) = kronos_auth::generate_api_token();
    let (user_scoped_tok, user_scoped_hash) = kronos_auth::generate_api_token();

    let verifier = Arc::new(ScopedTokenVerifier {
        tokens: vec![
            (
                admin_full_hash,
                ApiTokenIdentity {
                    subject: "uid-admin".into(),
                    username: "admin".into(),
                    display_name: None,
                    groups: vec!["admins".into()],
                    scopes: None,
                },
            ),
            (
                admin_scoped_hash,
                ApiTokenIdentity {
                    subject: "uid-admin".into(),
                    username: "admin".into(),
                    display_name: None,
                    groups: vec!["admins".into()],
                    scopes: Some(vec!["items.read".into()]),
                },
            ),
            (
                user_scoped_hash,
                ApiTokenIdentity {
                    subject: "uid-user".into(),
                    username: "user".into(),
                    display_name: None,
                    groups: vec!["users".into()],
                    scopes: Some(vec!["items.read".into(), "admin.only".into()]),
                },
            ),
        ],
    });

    let mut cfg = local_cfg();
    cfg.roles.insert("admin".into(), vec!["admins".into()]);
    let server = server_cfg();
    let auth = Auth::builder(cfg, &server)
        .api_tokens(verifier)
        .permission_resolver(Arc::new(MockResolver))
        .build()
        .unwrap();
    let router = Server::new(server).app(auth.install(api().route(
        "/api/v1/perms",
        get(|p: Principal| async move { axum::Json(p) }),
    )));

    // Unscoped admin token keeps * and admin role
    let resp = router
        .clone()
        .oneshot(
            Request::get("/api/v1/admin")
                .header(header::AUTHORIZATION, format!("Bearer {admin_full_tok}"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);

    // Scoped admin token loses admin role and wildcard
    let resp = router
        .clone()
        .oneshot(
            Request::get("/api/v1/admin")
                .header(header::AUTHORIZATION, format!("Bearer {admin_scoped_tok}"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::FORBIDDEN);

    let resp = router
        .clone()
        .oneshot(
            Request::get("/api/v1/perms")
                .header(header::AUTHORIZATION, format!("Bearer {admin_scoped_tok}"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let body = json(resp).await;
    assert_eq!(body["permissions"], serde_json::json!(["items.read"]));

    // Non-admin scoped token intersects resolved ∩ scopes (cannot escalate to admin.only)
    let resp = router
        .oneshot(
            Request::get("/api/v1/perms")
                .header(header::AUTHORIZATION, format!("Bearer {user_scoped_tok}"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let body = json(resp).await;
    assert_eq!(body["permissions"], serde_json::json!(["items.read"]));
}

#[tokio::test]
async fn api_tokens_and_dev() {
    let (token, hash) = kronos_auth::generate_api_token();
    let app_ = app(local_cfg(), "192.0.2.1:1", Some(Arc::new(Tokens(hash))));
    let ok = app_
        .clone()
        .oneshot(
            Request::get("/api/v1/whoami")
                .header(header::AUTHORIZATION, format!("Bearer {token}"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(ok.status(), StatusCode::OK);
    let bad = app_
        .oneshot(
            Request::get("/api/v1/whoami")
                .header(header::AUTHORIZATION, "Bearer kt_wrong")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(bad.status(), StatusCode::UNAUTHORIZED);

    let mut dev = AuthConfig::default();
    dev.dev.enabled = true;
    dev.roles.insert("admin".into(), vec!["admins".into()]);
    let resp = app(dev, "127.0.0.1:1", None)
        .oneshot(Request::get("/api/v1/admin").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
}

#[test]
fn config_validation() {
    use kronos_config::Validator;
    let mut v = Validator::default();
    AuthConfig::default().validate(&mut v, false);
    assert!(!v.is_ok(), "no method enabled must fail");

    let mut cfg = AuthConfig::default();
    cfg.oidc.enabled = true;
    let mut v = Validator::default();
    cfg.validate(&mut v, false);
    assert!(!v.is_ok(), "oidc without secret/issuer must fail");

    let mut v = Validator::default();
    local_cfg().validate(&mut v, false);
    assert!(v.is_ok());
}

/// The directory says who may still use the app; tokens keep the groups of the day they were made.
struct LeaverResolver;

#[async_trait]
impl kronos_auth::PermissionResolver for LeaverResolver {
    async fn standing(&self, p: &Principal, _signed_in_at: Option<i64>) -> kronos_auth::Standing {
        match p.username.as_str() {
            "gone" => kronos_auth::Standing::Gone,
            "demoted" => kronos_auth::Standing::Member {
                groups: vec!["users".into()],
            },
            _ => kronos_auth::Standing::Unknown,
        }
    }

    async fn resolve_permissions(
        &self,
        _: &Principal,
    ) -> anyhow::Result<std::collections::BTreeSet<String>> {
        Ok(std::collections::BTreeSet::new())
    }
}

#[tokio::test]
async fn tokens_lose_what_their_owner_lost() {
    let names = ["gone", "demoted", "admin"];
    let mut tokens = Vec::new();
    let mut raw = Vec::new();
    for name in names {
        let (token, hash) = kronos_auth::generate_api_token();
        raw.push(token);
        tokens.push((
            hash,
            ApiTokenIdentity {
                subject: format!("uid-{name}"),
                username: name.into(),
                display_name: None,
                groups: vec!["admins".into()],
                scopes: None,
            },
        ));
    }
    let mut cfg = local_cfg();
    cfg.roles.insert("admin".into(), vec!["admins".into()]);
    let server = server_cfg();
    let auth = Auth::builder(cfg, &server)
        .api_tokens(Arc::new(ScopedTokenVerifier { tokens }))
        .permission_resolver(Arc::new(LeaverResolver))
        .build()
        .unwrap();
    let router = Server::new(server).app(auth.install(api()));
    for (token, status) in raw.iter().zip([
        StatusCode::UNAUTHORIZED,
        StatusCode::FORBIDDEN,
        StatusCode::OK,
    ]) {
        let req = Request::get("/api/v1/admin")
            .header(header::AUTHORIZATION, format!("Bearer {token}"))
            .body(Body::empty())
            .unwrap();
        let resp = router.clone().oneshot(req).await.unwrap();
        assert_eq!(resp.status(), status);
    }
}
