use std::net::SocketAddr;

use ipnet::IpNet;
use kronos_config::Validator;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use url::Url;

/// `server:` section of every application config.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct ServerConfig {
    /// Public API listener.
    pub bind: SocketAddr,
    /// Internal admin listener: `/healthz`, `/readyz`, `/metrics`. Never expose it via Ingress.
    pub admin_bind: SocketAddr,
    /// External base URL of the application (e.g. `https://autoland.example.com`). Used for
    /// OIDC redirect defaults and the same-origin check of cookie-authenticated requests.
    pub public_url: Option<Url>,
    /// Origins allowed to call the API cross-origin. Empty = CORS disabled (recommended: serve
    /// SPA and API from the same origin).
    pub cors_allowed_origins: Vec<String>,
    /// Reverse proxies whose `X-Forwarded-For` is trusted to determine the client IP.
    #[schemars(with = "Vec<String>")]
    pub trusted_proxies: Vec<IpNet>,
    /// Maximum time to produce a response (streaming bodies like SSE/WebSocket are not limited).
    pub request_timeout_secs: u64,
    /// Maximum request body size in bytes.
    pub body_limit_bytes: usize,
    /// Grace period for in-flight requests after SIGTERM.
    pub shutdown_grace_secs: u64,
}

impl Default for ServerConfig {
    fn default() -> Self {
        Self {
            bind: SocketAddr::from(([0, 0, 0, 0], 8080)),
            admin_bind: SocketAddr::from(([0, 0, 0, 0], 9090)),
            public_url: None,
            cors_allowed_origins: Vec::new(),
            trusted_proxies: Vec::new(),
            request_timeout_secs: 30,
            body_limit_bytes: 2 * 1024 * 1024,
            shutdown_grace_secs: 20,
        }
    }
}

impl ServerConfig {
    /// Origin (`scheme://host[:port]`) of [`Self::public_url`].
    pub fn public_origin(&self) -> Option<String> {
        self.public_url
            .as_ref()
            .map(|u| u.origin().ascii_serialization())
    }

    /// Validates the section; call inside `v.section("server", |v| cfg.server.validate(v))`.
    pub fn validate(&self, v: &mut Validator) {
        v.check(
            self.bind != self.admin_bind,
            "admin_bind",
            "must differ from server.bind",
        );
        if let Some(url) = &self.public_url {
            v.check(
                matches!(url.scheme(), "http" | "https"),
                "public_url",
                "must be an http(s) URL",
            );
        }
        v.check(
            !self.cors_allowed_origins.iter().any(|o| o == "*"),
            "cors_allowed_origins",
            "wildcard '*' is not allowed together with cookie credentials",
        );
        v.check(
            self.request_timeout_secs > 0,
            "request_timeout_secs",
            "must be > 0",
        );
    }
}
