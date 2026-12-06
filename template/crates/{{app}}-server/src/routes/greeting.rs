use axum::extract::State;
use kronos_auth::Principal;
use kronos_http::Json;
use serde::Serialize;

use crate::AppState;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GreetingResponse {
    pub message: String,
    pub is_admin: bool,
}

/// `GET /api/v1/greeting` – example endpoint; requires a signed-in user.
pub async fn get_greeting(
    State(state): State<AppState>,
    principal: Principal,
) -> Json<GreetingResponse> {
    let name = principal
        .display_name
        .as_deref()
        .unwrap_or(&principal.username);
    Json(GreetingResponse {
        message: state.config.greeting.template.replace("{name}", name),
        is_admin: principal.is_admin(),
    })
}
