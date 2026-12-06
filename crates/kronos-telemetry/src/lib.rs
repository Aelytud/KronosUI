//! Logging and metrics bootstrap shared by every Kronos application.
//!
//! ```no_run
//! let cfg = kronos_telemetry::TelemetryConfig::default();
//! kronos_telemetry::init_tracing("myapp", &cfg).unwrap();
//! let metrics = kronos_telemetry::init_metrics().unwrap();
//! ```

use std::io::IsTerminal;

use metrics_exporter_prometheus::{PrometheusBuilder, PrometheusHandle};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use tracing_subscriber::EnvFilter;
use tracing_subscriber::layer::SubscriberExt;
use tracing_subscriber::util::SubscriberInitExt;

/// Output format of log lines.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum LogFormat {
    /// `pretty` when stdout is a terminal, `json` otherwise (containers).
    #[default]
    Auto,
    /// Human readable, colored output.
    Pretty,
    /// One JSON object per line (for Loki / Elastic / Vector).
    Json,
}

/// `telemetry:` section of every application config.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct TelemetryConfig {
    /// Default log filter directive (`RUST_LOG` takes precedence), e.g. `info` or `info,sqlx=warn`.
    pub log_level: String,
    /// Log output format.
    pub log_format: LogFormat,
}

impl Default for TelemetryConfig {
    fn default() -> Self {
        Self {
            log_level: "info".to_string(),
            log_format: LogFormat::Auto,
        }
    }
}

/// Errors raised while installing the global subscriber or recorder.
#[derive(Debug, thiserror::Error)]
pub enum TelemetryError {
    #[error("invalid log filter '{directive}': {source}")]
    Filter {
        directive: String,
        #[source]
        source: tracing_subscriber::filter::ParseError,
    },
    #[error("failed to install tracing subscriber: {0}")]
    Subscriber(#[from] tracing_subscriber::util::TryInitError),
    #[error("failed to install Prometheus recorder: {0}")]
    Metrics(#[from] metrics_exporter_prometheus::BuildError),
}

/// Installs the global `tracing` subscriber.
///
/// Filter precedence: `RUST_LOG` > `cfg.log_level`. Noisy HTTP internals are capped at `warn`
/// unless explicitly overridden.
pub fn init_tracing(app: &str, cfg: &TelemetryConfig) -> Result<(), TelemetryError> {
    let filter = if let Ok(filter) = EnvFilter::try_from_default_env() {
        filter
    } else {
        let directive = format!("hyper=warn,h2=warn,rustls=warn,{}", cfg.log_level);
        EnvFilter::try_new(&directive)
            .map_err(|source| TelemetryError::Filter { directive, source })?
    };

    let json = match cfg.log_format {
        LogFormat::Json => true,
        LogFormat::Pretty => false,
        LogFormat::Auto => !std::io::stdout().is_terminal(),
    };

    let registry = tracing_subscriber::registry().with(filter);
    if json {
        registry
            .with(
                tracing_subscriber::fmt::layer()
                    .json()
                    .flatten_event(true)
                    .with_current_span(true)
                    .with_span_list(false),
            )
            .try_init()?;
    } else {
        registry.with(tracing_subscriber::fmt::layer()).try_init()?;
    }

    tracing::info!(
        app,
        version = env!("CARGO_PKG_VERSION"),
        "telemetry initialized"
    );
    Ok(())
}

/// Installs the global Prometheus `metrics` recorder and returns the handle used to render
/// `/metrics` (served by `kronos-http` on the admin port).
///
/// Call `handle.run_upkeep()` periodically; `kronos_http::Server` does this for you.
pub fn init_metrics() -> Result<PrometheusHandle, TelemetryError> {
    Ok(PrometheusBuilder::new().install_recorder()?)
}

/// Re-exported so applications do not need a direct dependency.
pub use metrics_exporter_prometheus::PrometheusHandle as MetricsHandle;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_config_is_info_auto() {
        let cfg = TelemetryConfig::default();
        assert_eq!(cfg.log_level, "info");
        assert_eq!(cfg.log_format, LogFormat::Auto);
    }
}
