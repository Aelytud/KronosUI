#![allow(clippy::unwrap_used)]

use std::net::SocketAddr;
use std::sync::Arc;

use axum::body::Body;
use axum::extract::ConnectInfo;
use axum::http::{Request, StatusCode};
use tower::ServiceExt as _;

use {{app}}_core::Config;
use {{app}}_server::{AppState, router};

/// The production stack: Kronos middleware + auth + app routes.
fn app(cfg: Config) -> axum::Router {
    let auth = kronos_auth::Auth::builder(cfg.auth.clone(), &cfg.server)
        .build()
        .unwrap();
    let server = kronos_http::Server::new(cfg.server.clone());
    server.app(auth.install(router(AppState::new(Arc::new(cfg)))))
}

fn get(uri: &str) -> Request<Body> {
    let mut req = Request::get(uri).body(Body::empty()).unwrap();
    req.extensions_mut()
        .insert(ConnectInfo(SocketAddr::from(([127, 0, 0, 1], 4000))));
    req
}

async fn json(resp: axum::response::Response) -> serde_json::Value {
    let bytes = axum::body::to_bytes(resp.into_body(), usize::MAX)
        .await
        .unwrap();
    serde_json::from_slice(&bytes).unwrap()
}

#[tokio::test]
async fn anonymous_gets_problem_json_401() {
    let mut cfg = Config::default();
    cfg.auth.forward_auth.enabled = true;
    cfg.auth.forward_auth.trusted_proxies = vec!["10.0.0.0/8".parse().unwrap()];

    let resp = app(cfg).oneshot(get("/api/v1/greeting")).await.unwrap();
    assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
    assert_eq!(json(resp).await["code"], "unauthenticated");
}

#[tokio::test]
async fn dev_user_is_greeted() {
    let mut cfg = Config::default();
    cfg.auth.dev.enabled = true;

    let resp = app(cfg).oneshot(get("/api/v1/greeting")).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let body = json(resp).await;
    assert!(
        body["message"].as_str().unwrap().starts_with("Hello, "),
        "{body}"
    );
}
