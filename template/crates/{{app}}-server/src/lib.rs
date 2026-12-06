//! {{app_title}} HTTP API (`/api/v1/*`). Middleware, auth endpoints, health and metrics come
//! from `kronos-http` / `kronos-auth`.

pub mod error;
pub mod routes;
pub mod state;

pub use routes::router;
pub use state::AppState;
