//! Liveness and readiness.
//!
//! * `GET /healthz` – process is alive (always 200 while the server runs).
//! * `GET /readyz`  – every registered check passes and no shutdown is in progress.
//!
//! ```no_run
//! # let pool: () = ();
//! let health = kronos_http::Health::new();
//! health.add_check("database", move || async move {
//!     // e.g. sqlx::query("SELECT 1").execute(&pool).await.map(|_| ()).map_err(|e| e.to_string())
//!     Ok(())
//! });
//! ```

use std::collections::BTreeMap;
use std::future::Future;
use std::pin::Pin;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, RwLock};
use std::time::Duration;

use axum::Json;
use axum::extract::State;
use axum::response::IntoResponse;
use futures::future::join_all;
use http::StatusCode;
use serde::Serialize;

type CheckFuture = Pin<Box<dyn Future<Output = Result<(), String>> + Send>>;
type CheckFn = Arc<dyn Fn() -> CheckFuture + Send + Sync>;

const CHECK_TIMEOUT: Duration = Duration::from_secs(3);

/// Registry of readiness checks. Cheap to clone.
#[derive(Clone, Default)]
pub struct Health {
    inner: Arc<Inner>,
}

#[derive(Default)]
struct Inner {
    checks: RwLock<Vec<(String, CheckFn)>>,
    draining: AtomicBool,
}

impl std::fmt::Debug for Health {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let names: Vec<String> = self
            .inner
            .checks
            .read()
            .map_or_default(|c| c.iter().map(|(n, _)| n.clone()).collect());
        f.debug_struct("Health")
            .field("checks", &names)
            .field("draining", &self.inner.draining.load(Ordering::Relaxed))
            .finish()
    }
}

#[derive(Debug, Serialize)]
struct Report {
    status: &'static str,
    checks: BTreeMap<String, String>,
}

impl Health {
    pub fn new() -> Self {
        Self::default()
    }

    /// Registers a readiness check. It runs on every `/readyz` call with a 3 s timeout.
    pub fn add_check<F, Fut>(&self, name: impl Into<String>, check: F)
    where
        F: Fn() -> Fut + Send + Sync + 'static,
        Fut: Future<Output = Result<(), String>> + Send + 'static,
    {
        let f: CheckFn = Arc::new(move || Box::pin(check()));
        if let Ok(mut checks) = self.inner.checks.write() {
            checks.push((name.into(), f));
        }
    }

    /// Marks the instance as draining: `/readyz` returns 503 so load balancers stop routing.
    pub fn set_draining(&self) {
        self.inner.draining.store(true, Ordering::SeqCst);
    }

    /// Runs all checks; returns `(ready, per-check status)`.
    pub async fn check(&self) -> (bool, BTreeMap<String, String>) {
        let checks: Vec<(String, CheckFn)> = self.inner.checks.read().map_or_default(|c| c.clone());

        let results = join_all(checks.into_iter().map(|(name, f)| async move {
            let outcome = match tokio::time::timeout(CHECK_TIMEOUT, f()).await {
                Ok(Ok(())) => Ok(()),
                Ok(Err(e)) => Err(e),
                Err(_) => Err("timed out".to_string()),
            };
            (name, outcome)
        }))
        .await;

        let mut ready = !self.inner.draining.load(Ordering::SeqCst);
        let mut report = BTreeMap::new();
        if !ready {
            report.insert("shutdown".to_string(), "draining".to_string());
        }
        for (name, outcome) in results {
            match outcome {
                Ok(()) => {
                    report.insert(name, "ok".to_string());
                }
                Err(err) => {
                    ready = false;
                    tracing::warn!(check = %name, error = %err, "readiness check failed");
                    report.insert(name, err);
                }
            }
        }
        (ready, report)
    }
}

pub(crate) async fn healthz() -> impl IntoResponse {
    Json(serde_json::json!({ "status": "ok" }))
}

pub(crate) async fn readyz(State(health): State<Health>) -> impl IntoResponse {
    let (ready, checks) = health.check().await;
    let status = if ready {
        StatusCode::OK
    } else {
        StatusCode::SERVICE_UNAVAILABLE
    };
    (
        status,
        Json(Report {
            status: if ready { "ready" } else { "not_ready" },
            checks,
        }),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn failing_check_and_draining_make_not_ready() {
        let health = Health::new();
        health.add_check("ok", || async { Ok(()) });
        assert!(health.check().await.0);

        health.add_check("db", || async { Err("connection refused".to_string()) });
        let (ready, report) = health.check().await;
        assert!(!ready);
        assert_eq!(report["db"], "connection refused");

        let h2 = Health::new();
        h2.set_draining();
        assert!(!h2.check().await.0);
    }
}
