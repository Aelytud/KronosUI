use axum::http::StatusCode;
use kronos_http::ApiError;

/// Domain errors of the API. Map every variant to an RFC 9457 `ApiError` with a stable `code`.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("{0} not found")]
    NotFound(String),
}

impl From<AppError> for ApiError {
    fn from(err: AppError) -> Self {
        match &err {
            AppError::NotFound(_) => {
                ApiError::new(StatusCode::NOT_FOUND, "not_found").detail(err.to_string())
            }
        }
    }
}
