//! PostgreSQL access for Kronos applications (`sqlx`).
//!
//! ```ignore
//! # async fn f(cfg: kronos_db::DatabaseConfig, server: &kronos_http::Server) -> anyhow::Result<()> {
//! let pool = kronos_db::connect(&cfg).await?;
//! kronos_db::migrate(&pool, &sqlx::migrate!("../../migrations"), &cfg).await?;
//! kronos_db::register_health(server.health(), pool.clone());
//! # Ok(()) }
//! ```

use std::time::Duration;

use kronos_config::Validator;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use sqlx::migrate::Migrator;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};

pub use sqlx::PgPool;

/// `database:` section of applications with a database.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct DatabaseConfig {
    /// `postgres://user:pass@host:5432/db?sslmode=require`. Provide via env
    /// (`<APP>_DATABASE__URL`), never in the config file.
    pub url: Option<String>,
    pub max_connections: u32,
    pub min_connections: u32,
    pub acquire_timeout_secs: u64,
    /// Apply pending migrations on startup. Disable when migrations run as a separate job.
    pub run_migrations: bool,
}

impl Default for DatabaseConfig {
    fn default() -> Self {
        Self {
            url: None,
            max_connections: 10,
            min_connections: 1,
            acquire_timeout_secs: 5,
            run_migrations: true,
        }
    }
}

impl DatabaseConfig {
    /// Validates the section; `required` = the app cannot run without a database.
    pub fn validate(&self, v: &mut Validator, required: bool) {
        if required {
            v.check(
                self.url.as_deref().is_some_and(|u| !u.trim().is_empty()),
                "url",
                "required",
            );
        }
        if let Some(url) = &self.url {
            v.check(
                url.parse::<PgConnectOptions>().is_ok(),
                "url",
                "must be a valid postgres:// URL",
            );
        }
        v.check(
            self.max_connections >= self.min_connections && self.max_connections > 0,
            "max_connections",
            "must be > 0 and ≥ min_connections",
        );
    }

    /// Whether a database URL is configured.
    pub fn is_configured(&self) -> bool {
        self.url.as_deref().is_some_and(|u| !u.trim().is_empty())
    }
}

/// Opens the connection pool (lazily retried by sqlx; fails fast on an invalid URL).
pub async fn connect(cfg: &DatabaseConfig) -> anyhow::Result<PgPool> {
    let url = cfg
        .url
        .as_deref()
        .filter(|u| !u.trim().is_empty())
        .ok_or_else(|| anyhow::anyhow!("database.url is not configured"))?;
    let options: PgConnectOptions = url
        .parse()
        .map_err(|e| anyhow::anyhow!("invalid database.url: {e}"))?;
    let pool = PgPoolOptions::new()
        .max_connections(cfg.max_connections)
        .min_connections(cfg.min_connections)
        .acquire_timeout(Duration::from_secs(cfg.acquire_timeout_secs))
        .connect_with(options)
        .await
        .map_err(|e| anyhow::anyhow!("cannot connect to database: {e}"))?;
    tracing::info!(max_connections = cfg.max_connections, "database pool ready");
    Ok(pool)
}

/// Runs `migrator` if `cfg.run_migrations`.
pub async fn migrate(
    pool: &PgPool,
    migrator: &Migrator,
    cfg: &DatabaseConfig,
) -> anyhow::Result<()> {
    if !cfg.run_migrations {
        tracing::info!("database.run_migrations=false; skipping migrations");
        return Ok(());
    }
    migrator
        .run(pool)
        .await
        .map_err(|e| anyhow::anyhow!("database migration failed: {e}"))?;
    tracing::info!("database migrations applied");
    Ok(())
}

/// Adds a `database` readiness check (`SELECT 1`).
pub fn register_health(health: &kronos_http::Health, pool: PgPool) {
    health.add_check("database", move || {
        let pool = pool.clone();
        async move {
            sqlx::query("SELECT 1")
                .execute(&pool)
                .await
                .map(|_| ())
                .map_err(|e| e.to_string())
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validation() {
        let mut v = Validator::default();
        DatabaseConfig::default().validate(&mut v, true);
        assert!(!v.is_ok());

        let mut v = Validator::default();
        DatabaseConfig {
            url: Some("postgres://u:p@localhost/db".into()),
            ..DatabaseConfig::default()
        }
        .validate(&mut v, true);
        assert!(v.is_ok());
    }
}
