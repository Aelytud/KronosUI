//! Uniform API errors as RFC 9457 `application/problem+json`.
//!
//! ```json
//! { "type": "about:blank", "title": "Not Found", "status": 404,
//!   "code": "not_found", "detail": "server 'abc' does not exist" }
//! ```
//!
//! * `code` is a stable, machine readable `snake_case` identifier (clients switch on it).
//! * `detail` is a human readable message. For 5xx errors it is always generic; the real cause
//!   is logged with the request span (incl. `x-request-id`).
//! * `errors` (optional) lists field-level validation problems.

use std::borrow::Cow;
use std::fmt;

use axum::extract::rejection::{JsonRejection, PathRejection, QueryRejection};
use axum::response::{IntoResponse, Response};
use http::header::{CONTENT_TYPE, RETRY_AFTER};
use http::{HeaderValue, StatusCode};
use serde::Serialize;

/// Media type of problem details responses.
pub const PROBLEM_JSON: &str = "application/problem+json";

/// Result alias for handlers.
pub type ApiResult<T> = Result<T, ApiError>;

/// A field-level validation problem.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct FieldError {
    /// JSON pointer-ish path of the offending field, e.g. `spec.cpu`.
    pub field: String,
    pub message: String,
}

/// An API error rendered as RFC 9457 problem details.
#[derive(Debug)]
pub struct ApiError {
    status: StatusCode,
    code: Cow<'static, str>,
    detail: Option<String>,
    errors: Vec<FieldError>,
    retry_after: Option<u64>,
    source: Option<anyhow::Error>,
}

impl ApiError {
    /// Generic constructor; prefer the named helpers below.
    pub fn new(status: StatusCode, code: impl Into<Cow<'static, str>>) -> Self {
        Self {
            status,
            code: code.into(),
            detail: None,
            errors: Vec::new(),
            retry_after: None,
            source: None,
        }
    }

    /// Sets the human readable detail (ignored in the response for 5xx).
    #[must_use]
    pub fn detail(mut self, detail: impl Into<String>) -> Self {
        self.detail = Some(detail.into());
        self
    }

    /// Adds a field-level validation error.
    #[must_use]
    pub fn field(mut self, field: impl Into<String>, message: impl Into<String>) -> Self {
        self.errors.push(FieldError {
            field: field.into(),
            message: message.into(),
        });
        self
    }

    /// Attaches the underlying cause (logged, never sent to the client).
    #[must_use]
    pub fn source(mut self, source: impl Into<anyhow::Error>) -> Self {
        self.source = Some(source.into());
        self
    }

    pub fn bad_request(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::BAD_REQUEST, "bad_request").detail(detail)
    }
    /// 422 with per-field problems; add them via [`ApiError::field`].
    pub fn validation(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::UNPROCESSABLE_ENTITY, "validation_failed").detail(detail)
    }
    pub fn unauthorized(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::UNAUTHORIZED, "unauthenticated").detail(detail)
    }
    pub fn forbidden(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::FORBIDDEN, "forbidden").detail(detail)
    }
    pub fn not_found(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::NOT_FOUND, "not_found").detail(detail)
    }
    pub fn conflict(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::CONFLICT, "conflict").detail(detail)
    }
    pub fn too_many_requests(retry_after_secs: u64) -> Self {
        let mut err = Self::new(StatusCode::TOO_MANY_REQUESTS, "rate_limited")
            .detail(format!("rate limit exceeded; retry in {retry_after_secs}s"));
        err.retry_after = Some(retry_after_secs);
        err
    }
    pub fn unavailable(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::SERVICE_UNAVAILABLE, "unavailable").detail(detail)
    }
    pub fn bad_gateway(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::BAD_GATEWAY, "upstream_error").detail(detail)
    }
    pub fn not_implemented(detail: impl Into<String>) -> Self {
        Self::new(StatusCode::NOT_IMPLEMENTED, "not_implemented").detail(detail)
    }
    /// 500 with a logged cause and a generic client message.
    pub fn internal(source: impl Into<anyhow::Error>) -> Self {
        Self::new(StatusCode::INTERNAL_SERVER_ERROR, "internal_error").source(source)
    }

    pub fn status(&self) -> StatusCode {
        self.status
    }

    pub fn code(&self) -> &str {
        &self.code
    }
}

impl fmt::Display for ApiError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{} {}", self.status.as_u16(), self.code)?;
        if let Some(detail) = &self.detail {
            write!(f, ": {detail}")?;
        }
        if let Some(source) = &self.source {
            write!(f, " ({source:#})")?;
        }
        Ok(())
    }
}

#[derive(Serialize)]
struct Problem<'a> {
    #[serde(rename = "type")]
    kind: &'static str,
    title: &'a str,
    status: u16,
    code: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    detail: Option<&'a str>,
    #[serde(skip_serializing_if = "<[_]>::is_empty")]
    errors: &'a [FieldError],
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let server_error = self.status.is_server_error();
        if server_error {
            tracing::error!(status = self.status.as_u16(), code = %self.code, error = %self, "request failed");
        } else if let Some(source) = &self.source {
            tracing::debug!(status = self.status.as_u16(), code = %self.code, error = %source, "request rejected");
        }

        let detail = if server_error && self.status == StatusCode::INTERNAL_SERVER_ERROR {
            Some("internal server error")
        } else {
            self.detail.as_deref()
        };
        let body = Problem {
            kind: "about:blank",
            title: self.status.canonical_reason().unwrap_or("Error"),
            status: self.status.as_u16(),
            code: &self.code,
            detail,
            errors: &self.errors,
        };
        let bytes = serde_json::to_vec(&body).unwrap_or_default();

        let mut resp = (self.status, bytes).into_response();
        resp.headers_mut()
            .insert(CONTENT_TYPE, HeaderValue::from_static(PROBLEM_JSON));
        if let Some(secs) = self.retry_after {
            resp.headers_mut()
                .insert(RETRY_AFTER, HeaderValue::from(secs));
        }
        resp
    }
}

impl From<anyhow::Error> for ApiError {
    fn from(err: anyhow::Error) -> Self {
        Self::internal(err)
    }
}

impl From<JsonRejection> for ApiError {
    fn from(rej: JsonRejection) -> Self {
        let status = rej.status();
        let code = if status == StatusCode::UNSUPPORTED_MEDIA_TYPE {
            "unsupported_media_type"
        } else {
            "invalid_body"
        };
        Self::new(status, code).detail(rej.body_text())
    }
}

impl From<QueryRejection> for ApiError {
    fn from(rej: QueryRejection) -> Self {
        Self::new(StatusCode::BAD_REQUEST, "invalid_query").detail(rej.body_text())
    }
}

impl From<PathRejection> for ApiError {
    fn from(rej: PathRejection) -> Self {
        Self::new(rej.status(), "invalid_path").detail(rej.body_text())
    }
}

#[cfg(feature = "sqlx")]
impl From<sqlx::Error> for ApiError {
    fn from(err: sqlx::Error) -> Self {
        match &err {
            sqlx::Error::RowNotFound => Self::not_found("resource not found").source(err),
            sqlx::Error::Database(db) if db.is_unique_violation() => {
                Self::conflict("resource already exists").source(err)
            }
            sqlx::Error::Database(db) if db.is_foreign_key_violation() => {
                Self::conflict("resource is referenced by or references a missing resource")
                    .source(err)
            }
            sqlx::Error::PoolTimedOut => Self::unavailable("database unavailable").source(err),
            _ => Self::internal(err),
        }
    }
}

/// Converts any `Result<T, E>` into an internal [`ApiError`] (`.or_internal()?`).
pub trait ResultExt<T> {
    fn or_internal(self) -> ApiResult<T>;
}

impl<T, E> ResultExt<T> for Result<T, E>
where
    E: Into<anyhow::Error>,
{
    fn or_internal(self) -> ApiResult<T> {
        self.map_err(ApiError::internal)
    }
}

#[cfg(test)]
mod tests {
    use http_body_util::BodyExt;

    use super::*;

    async fn body(resp: Response) -> serde_json::Value {
        let bytes = resp.into_body().collect().await.unwrap().to_bytes();
        serde_json::from_slice(&bytes).unwrap()
    }

    #[tokio::test]
    async fn renders_problem_json() {
        let resp = ApiError::not_found("server 'x' does not exist").into_response();
        assert_eq!(resp.status(), StatusCode::NOT_FOUND);
        assert_eq!(resp.headers()[CONTENT_TYPE], PROBLEM_JSON);
        let json = body(resp).await;
        assert_eq!(json["code"], "not_found");
        assert_eq!(json["title"], "Not Found");
        assert_eq!(json["status"], 404);
        assert_eq!(json["detail"], "server 'x' does not exist");
        assert!(json.get("errors").is_none());
    }

    #[tokio::test]
    async fn hides_internal_details() {
        let resp = ApiError::internal(anyhow::anyhow!("password=hunter2")).into_response();
        let json = body(resp).await;
        assert_eq!(json["detail"], "internal server error");
        assert!(!json.to_string().contains("hunter2"));
    }

    #[tokio::test]
    async fn validation_lists_fields_and_rate_limit_sets_retry_after() {
        let json = body(
            ApiError::validation("invalid template")
                .field("spec.cpu", "must be > 0")
                .into_response(),
        )
        .await;
        assert_eq!(json["status"], 422);
        assert_eq!(json["errors"][0]["field"], "spec.cpu");

        let resp = ApiError::too_many_requests(7).into_response();
        assert_eq!(resp.headers()[RETRY_AFTER], "7");
    }
}
