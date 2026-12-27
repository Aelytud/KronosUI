//! Standard server: API listener with the Kronos middleware stack + internal admin listener.

use std::net::SocketAddr;
use std::sync::Arc;
use std::time::{Duration, Instant};

use axum::extract::{MatchedPath, Request, State};
use axum::http::{HeaderName, HeaderValue, Method, StatusCode, header};
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Extension, Router};
use kronos_telemetry::MetricsHandle;
use tokio::net::TcpListener;
use tokio_util::sync::CancellationToken;
use tower::ServiceBuilder;
use tower_http::catch_panic::CatchPanicLayer;
use tower_http::cors::{AllowOrigin, CorsLayer};
use tower_http::limit::RequestBodyLimitLayer;
use tower_http::request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer};
use tower_http::set_header::SetResponseHeaderLayer;
use tower_http::timeout::TimeoutLayer;
use tower_http::trace::TraceLayer;

use crate::config::ServerConfig;
use crate::error::ApiError;
use crate::extract::TrustedProxies;
use crate::health::{self, Health};

static REQUEST_ID: HeaderName = HeaderName::from_static("x-request-id");

/// Kronos HTTP server.
///
/// ```no_run
/// # async fn run(cfg: kronos_http::ServerConfig, api: axum::Router) -> anyhow::Result<()> {
/// let shutdown = kronos_http::shutdown_token();
/// let metrics = kronos_telemetry::init_metrics()?;
/// let server = kronos_http::Server::new(cfg).with_metrics(metrics);
/// server.health().add_check("database", || async { Ok(()) });
/// server.serve(api, shutdown).await
/// # }
/// ```
#[derive(Debug)]
pub struct Server {
    config: ServerConfig,
    health: Health,
    metrics: Option<MetricsHandle>,
}

impl Server {
    pub fn new(config: ServerConfig) -> Self {
        Self {
            config,
            health: Health::new(),
            metrics: None,
        }
    }

    /// Serves `/metrics` from this Prometheus handle on the admin listener.
    #[must_use]
    pub fn with_metrics(mut self, handle: MetricsHandle) -> Self {
        self.metrics = Some(handle);
        self
    }

    /// Readiness registry (add checks before calling [`Server::serve`]).
    pub fn health(&self) -> &Health {
        &self.health
    }

    /// Wraps `api` with the standard middleware stack. Exposed for integration tests.
    pub fn app(&self, api: Router) -> Router {
        apply_layers(api, &self.config)
    }

    /// The admin router (`/healthz`, `/readyz`, `/metrics`). Exposed for integration tests.
    pub fn admin_app(&self) -> Router {
        let mut router = Router::new()
            .route("/healthz", get(health::healthz))
            .route("/readyz", get(health::readyz))
            .with_state(self.health.clone());
        if let Some(handle) = self.metrics.clone() {
            router = router.route(
                "/metrics",
                get(move || {
                    let handle = handle.clone();
                    async move { handle.render() }
                }),
            );
        }
        router
    }

    /// Serves only the admin listener (`/healthz`, `/readyz`, `/metrics`) until `shutdown`.
    /// For processes without an HTTP API (operators, workers) or with their own listener
    /// (reverse proxies).
    pub async fn serve_admin(self, shutdown: CancellationToken) -> anyhow::Result<()> {
        let listener = TcpListener::bind(self.config.admin_bind)
            .await
            .map_err(|e| {
                anyhow::anyhow!(
                    "failed to bind server.admin_bind {}: {e}",
                    self.config.admin_bind
                )
            })?;
        tracing::info!(admin_bind = %self.config.admin_bind, "admin listening");
        self.spawn_metrics_upkeep(&shutdown);
        let health = self.health.clone();
        axum::serve(listener, self.admin_app())
            .with_graceful_shutdown(async move {
                shutdown.cancelled().await;
                health.set_draining();
            })
            .await?;
        Ok(())
    }

    fn spawn_metrics_upkeep(&self, shutdown: &CancellationToken) {
        if let Some(handle) = self.metrics.clone() {
            let token = shutdown.clone();
            tokio::spawn(async move {
                let mut tick = tokio::time::interval(Duration::from_secs(10));
                loop {
                    tokio::select! {
                        () = token.cancelled() => break,
                        _ = tick.tick() => handle.run_upkeep(),
                    }
                }
            });
        }
    }

    /// Binds both listeners and serves until `shutdown` is cancelled, then drains in-flight
    /// requests for `server.shutdown_grace_secs`.
    pub async fn serve(self, api: Router, shutdown: CancellationToken) -> anyhow::Result<()> {
        let app = self.app(api);
        let admin = self.admin_app();

        let api_listener = TcpListener::bind(self.config.bind)
            .await
            .map_err(|e| anyhow::anyhow!("failed to bind server.bind {}: {e}", self.config.bind))?;
        let admin_listener = TcpListener::bind(self.config.admin_bind)
            .await
            .map_err(|e| {
                anyhow::anyhow!(
                    "failed to bind server.admin_bind {}: {e}",
                    self.config.admin_bind
                )
            })?;
        tracing::info!(bind = %self.config.bind, admin_bind = %self.config.admin_bind, "listening");

        self.spawn_metrics_upkeep(&shutdown);

        let health = self.health.clone();
        let grace = Duration::from_secs(self.config.shutdown_grace_secs);
        let drain = {
            let token = shutdown.clone();
            async move {
                token.cancelled().await;
                health.set_draining();
                tracing::info!(grace_secs = grace.as_secs(), "draining connections");
            }
        };

        let api_server = axum::serve(
            api_listener,
            app.into_make_service_with_connect_info::<SocketAddr>(),
        )
        .with_graceful_shutdown(drain);
        let admin_server = axum::serve(admin_listener, admin)
            .with_graceful_shutdown(shutdown.clone().cancelled_owned());

        let deadline = async {
            shutdown.cancelled().await;
            tokio::time::sleep(grace).await;
        };

        tokio::select! {
            res = async { tokio::try_join!(api_server.into_future(), admin_server.into_future()) } => {
                res?;
            }
            () = deadline => {
                tracing::warn!("grace period elapsed; aborting remaining connections");
            }
        }
        tracing::info!("server stopped");
        Ok(())
    }
}

fn apply_layers(api: Router, cfg: &ServerConfig) -> Router {
    let trusted = TrustedProxies(Arc::new(cfg.trusted_proxies.clone()));
    let guard = OriginGuard {
        allowed: cfg
            .public_origin()
            .into_iter()
            .chain(cfg.cors_allowed_origins.iter().cloned())
            .collect::<Vec<_>>()
            .into(),
    };

    let mut router = api
        .fallback(|| async { ApiError::not_found("no such route") })
        .method_not_allowed_fallback(|| async {
            ApiError::new(StatusCode::METHOD_NOT_ALLOWED, "method_not_allowed")
        })
        .layer(middleware::from_fn_with_state(guard, origin_guard))
        .layer(RequestBodyLimitLayer::new(cfg.body_limit_bytes))
        .layer(TimeoutLayer::with_status_code(
            StatusCode::GATEWAY_TIMEOUT,
            Duration::from_secs(cfg.request_timeout_secs),
        ))
        .layer(middleware::from_fn(record_metrics));

    if !cfg.cors_allowed_origins.is_empty() {
        let origins: Vec<HeaderValue> = cfg
            .cors_allowed_origins
            .iter()
            .filter_map(|o| HeaderValue::from_str(o).ok())
            .collect();
        router = router.layer(
            CorsLayer::new()
                .allow_origin(AllowOrigin::list(origins))
                .allow_credentials(true)
                .allow_methods([
                    Method::GET,
                    Method::POST,
                    Method::PUT,
                    Method::PATCH,
                    Method::DELETE,
                ])
                .allow_headers([
                    header::CONTENT_TYPE,
                    header::AUTHORIZATION,
                    REQUEST_ID.clone(),
                ])
                .max_age(Duration::from_secs(600)),
        );
    }

    router.layer(
        ServiceBuilder::new()
            .layer(CatchPanicLayer::custom(|_| {
                ApiError::internal(anyhow::anyhow!("handler panicked")).into_response()
            }))
            .layer(SetRequestIdLayer::new(REQUEST_ID.clone(), MakeRequestUuid))
            .layer(TraceLayer::new_for_http().make_span_with(|req: &Request| {
                let request_id = req
                    .headers()
                    .get(&REQUEST_ID)
                    .and_then(|v| v.to_str().ok())
                    .unwrap_or_default();
                tracing::info_span!(
                    "http",
                    method = %req.method(),
                    path = %req.uri().path(),
                    request_id,
                )
            }))
            .layer(PropagateRequestIdLayer::new(REQUEST_ID.clone()))
            .layer(Extension(trusted))
            .layer(SetResponseHeaderLayer::if_not_present(
                header::X_CONTENT_TYPE_OPTIONS,
                HeaderValue::from_static("nosniff"),
            ))
            .layer(SetResponseHeaderLayer::if_not_present(
                header::X_FRAME_OPTIONS,
                HeaderValue::from_static("DENY"),
            ))
            .layer(SetResponseHeaderLayer::if_not_present(
                header::REFERRER_POLICY,
                HeaderValue::from_static("strict-origin-when-cross-origin"),
            ))
            .layer(SetResponseHeaderLayer::if_not_present(
                header::CACHE_CONTROL,
                HeaderValue::from_static("no-store"),
            )),
    )
}

/// Records `http_requests_total` and `http_request_duration_seconds` per route template.
async fn record_metrics(req: Request, next: Next) -> Response {
    let start = Instant::now();
    let method = req.method().to_string();
    let route = req
        .extensions()
        .get::<MatchedPath>()
        .map_or_else(|| "unmatched".to_string(), |p| p.as_str().to_string());
    let resp = next.run(req).await;
    let status = resp.status().as_u16().to_string();
    let labels = [("method", method), ("route", route), ("status", status)];
    metrics::counter!("http_requests_total", &labels).increment(1);
    metrics::histogram!("http_request_duration_seconds", &labels)
        .record(start.elapsed().as_secs_f64());
    resp
}

#[derive(Clone)]
struct OriginGuard {
    allowed: Arc<[String]>,
}

/// CSRF defence for cookie-authenticated requests (OWASP "verify origin"):
/// state-changing requests carrying cookies must come from an allowed origin. Browsers always
/// send `Origin` (or `Sec-Fetch-Site`) on such requests; non-browser clients are unaffected.
/// Opening a WebSocket is a GET, but no CORS check protects it, so it counts as well.
async fn origin_guard(State(guard): State<OriginGuard>, req: Request, next: Next) -> Response {
    let unsafe_method = !matches!(*req.method(), Method::GET | Method::HEAD | Method::OPTIONS);
    let websocket = req
        .headers()
        .get(header::UPGRADE)
        .is_some_and(|v| v.as_bytes().eq_ignore_ascii_case(b"websocket"));
    if (unsafe_method || websocket) && req.headers().contains_key(header::COOKIE) {
        let headers = req.headers();
        let origin = headers.get(header::ORIGIN).and_then(|v| v.to_str().ok());
        let fetch_site = headers.get("sec-fetch-site").and_then(|v| v.to_str().ok());
        let host_origin = headers
            .get(header::HOST)
            .and_then(|v| v.to_str().ok())
            .map(str::to_ascii_lowercase);

        let ok = match (origin, fetch_site) {
            (Some(origin), _) => {
                let origin = origin.to_ascii_lowercase();
                guard
                    .allowed
                    .iter()
                    .any(|a| a.eq_ignore_ascii_case(&origin))
                    || (guard.allowed.is_empty()
                        && host_origin.is_some_and(|h| {
                            origin == format!("https://{h}") || origin == format!("http://{h}")
                        }))
            }
            (None, Some(site)) => matches!(site, "same-origin" | "none"),
            (None, None) => true,
        };
        if !ok {
            return ApiError::forbidden("cross-origin request rejected").into_response();
        }
    }
    next.run(req).await
}

#[cfg(test)]
mod tests {
    use axum::body::Body;
    use axum::routing::post;
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    use super::*;

    fn test_app(public_url: Option<&str>) -> Router {
        let cfg = ServerConfig {
            public_url: public_url.map(|u| u.parse().unwrap()),
            ..ServerConfig::default()
        };
        let api = Router::new().route(
            "/api/v1/thing",
            post(|| async { "ok" }).get(|| async { "ok" }),
        );
        Server::new(cfg).app(api)
    }

    fn post_req(origin: Option<&str>, cookie: bool) -> Request {
        let mut b = http::Request::post("/api/v1/thing").header(header::HOST, "app.example.com");
        if let Some(o) = origin {
            b = b.header(header::ORIGIN, o);
        }
        if cookie {
            b = b.header(header::COOKIE, "s=1");
        }
        b.body(Body::empty()).unwrap()
    }

    #[tokio::test]
    async fn origin_guard_blocks_cross_site_cookie_posts() {
        let app = test_app(Some("https://app.example.com"));
        let ok = app
            .clone()
            .oneshot(post_req(Some("https://app.example.com"), true))
            .await
            .unwrap();
        assert_eq!(ok.status(), StatusCode::OK);
        let evil = app
            .clone()
            .oneshot(post_req(Some("https://evil.test"), true))
            .await
            .unwrap();
        assert_eq!(evil.status(), StatusCode::FORBIDDEN);
        let no_cookie = app
            .oneshot(post_req(Some("https://evil.test"), false))
            .await
            .unwrap();
        assert_eq!(no_cookie.status(), StatusCode::OK);
    }

    #[tokio::test]
    async fn origin_guard_covers_websockets_but_not_plain_reads() {
        let app = test_app(Some("https://app.example.com"));
        for (origin, upgrade, status) in [
            ("https://app.example.com", true, StatusCode::OK),
            ("https://other.example.com", true, StatusCode::FORBIDDEN),
            ("https://other.example.com", false, StatusCode::OK),
        ] {
            let mut req = post_req(Some(origin), true);
            *req.method_mut() = Method::GET;
            if upgrade {
                req.headers_mut()
                    .insert(header::UPGRADE, HeaderValue::from_static("WebSocket"));
            }
            let resp = app.clone().oneshot(req).await.unwrap();
            assert_eq!(resp.status(), status, "{origin} {upgrade}");
        }
    }

    #[tokio::test]
    async fn host_fallback_without_public_url() {
        let app = test_app(None);
        let ok = app
            .clone()
            .oneshot(post_req(Some("https://app.example.com"), true))
            .await
            .unwrap();
        assert_eq!(ok.status(), StatusCode::OK);
        let evil = app
            .oneshot(post_req(Some("https://evil.test"), true))
            .await
            .unwrap();
        assert_eq!(evil.status(), StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn unknown_route_is_problem_json_with_request_id() {
        let resp = test_app(None)
            .oneshot(
                http::Request::get("/api/v1/nope")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::NOT_FOUND);
        assert_eq!(resp.headers()[header::CONTENT_TYPE], crate::PROBLEM_JSON);
        assert!(resp.headers().contains_key("x-request-id"));
        assert_eq!(resp.headers()[header::X_CONTENT_TYPE_OPTIONS], "nosniff");
        let body = resp.into_body().collect().await.unwrap().to_bytes();
        assert!(String::from_utf8_lossy(&body).contains("\"not_found\""));
    }

    #[tokio::test]
    async fn admin_endpoints() {
        let server = Server::new(ServerConfig::default());
        let admin = server.admin_app();
        let resp = admin
            .clone()
            .oneshot(http::Request::get("/healthz").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        server.health().set_draining();
        let resp = admin
            .oneshot(http::Request::get("/readyz").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::SERVICE_UNAVAILABLE);
    }
}
