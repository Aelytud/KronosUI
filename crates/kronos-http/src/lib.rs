//! HTTP foundation shared by every Kronos application.
//!
//! * [`Server`] – API listener with the standard middleware stack (request id, tracing,
//!   metrics, timeout, body limit, CORS, same-origin guard, security headers, panic → 500)
//!   and an internal admin listener (`/healthz`, `/readyz`, `/metrics`).
//! * [`ApiError`] – RFC 9457 problem details; [`Json`], [`Query`], [`Path`] reject with it.
//! * [`shutdown_token`] – SIGTERM/Ctrl-C → [`CancellationToken`].
//! * [`ClientIp`] / [`PeerIp`] – spoof-safe client address resolution.

mod config;
mod error;
mod extract;
mod health;
mod server;
mod shutdown;

pub use config::ServerConfig;
pub use error::{ApiError, ApiResult, FieldError, PROBLEM_JSON, ResultExt};
pub use extract::{ClientIp, Json, Path, PeerIp, Query, TrustedProxies, normalize as normalize_ip};
pub use health::Health;
pub use server::Server;
pub use shutdown::shutdown_token;
pub use tokio_util::sync::CancellationToken;
