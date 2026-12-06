mod greeting;

use axum::Router;
use axum::routing::get;

use crate::AppState;

/// Builds the API router (wrap it with `Auth::install` and serve it with `kronos_http::Server`).
pub fn router(state: AppState) -> Router {
    Router::new()
        .route("/api/v1/greeting", get(greeting::get_greeting))
        .with_state(state)
}
