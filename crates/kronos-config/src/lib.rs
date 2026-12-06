//! Layered application configuration for Kronos applications.
//!
//! Every application has exactly **one** config file (`<app>.yaml`, `snake_case` keys). Values are
//! layered, later layers win:
//!
//! 1. `Default` implementation of the config struct
//! 2. the YAML file (`--config` / `<APP>_CONFIG`, default `./<app>.yaml` if present)
//! 3. environment variables `<APP>_<SECTION>__<KEY>` (double underscore = nesting), e.g.
//!    `AUTOLAND_AUTH__SESSION__SECRET` → `auth.session.secret`
//!
//! Environment variables without a `__` are ignored on purpose: this keeps Kubernetes service-link
//! variables (`<APP>_SERVICE_HOST`, …) and `<APP>_CONFIG` from leaking into the config tree.
//!
//! After loading, [`AppConfig::validate`] runs and all problems are reported at once.

use std::fmt;
use std::path::{Path, PathBuf};

use figment::Figment;
use figment::providers::{Env, Format, Serialized, Yaml};
use schemars::JsonSchema;
use serde::Serialize;
use serde::de::DeserializeOwned;

#[cfg(feature = "reload")]
pub mod reload;

/// Implemented by the root config struct of an application.
pub trait AppConfig: DeserializeOwned + Serialize + JsonSchema + Default {
    /// Lower-case application name: used for the default file name and the env prefix.
    const APP: &'static str;

    /// Semantic validation that cannot be expressed by types. Report every problem via `v`.
    fn validate(&self, v: &mut Validator) {
        let _ = v;
    }
}

/// Collects validation problems with their config path.
#[derive(Debug, Default)]
pub struct Validator {
    prefix: Vec<String>,
    errors: Vec<String>,
}

impl Validator {
    /// Records `message` for `field` (relative to the current section) unless `ok` holds.
    pub fn check(&mut self, ok: bool, field: &str, message: impl fmt::Display) {
        if !ok {
            self.error(field, message);
        }
    }

    /// Unconditionally records a problem for `field`.
    pub fn error(&mut self, field: &str, message: impl fmt::Display) {
        let mut path = self.prefix.join(".");
        if !field.is_empty() {
            if !path.is_empty() {
                path.push('.');
            }
            path.push_str(field);
        }
        self.errors.push(format!("{path}: {message}"));
    }

    /// Runs `f` with `section` appended to the current path (e.g. `auth` → `auth.oidc`).
    pub fn section(&mut self, section: &str, f: impl FnOnce(&mut Self)) {
        self.prefix.push(section.to_string());
        f(self);
        self.prefix.pop();
    }

    /// Returns `true` when no problem was recorded.
    pub fn is_ok(&self) -> bool {
        self.errors.is_empty()
    }

    fn finish(self) -> Result<(), ConfigError> {
        if self.errors.is_empty() {
            Ok(())
        } else {
            Err(ConfigError::Invalid(self.errors))
        }
    }
}

/// Configuration loading / validation failure.
#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("config file '{0}' does not exist")]
    NotFound(PathBuf),
    #[error("failed to parse configuration: {0}")]
    Parse(#[from] Box<figment::Error>),
    #[error("invalid configuration:\n  - {}", .0.join("\n  - "))]
    Invalid(Vec<String>),
}

/// Where the configuration file comes from.
#[derive(Debug, Clone, Default)]
pub struct Source {
    /// Explicit file (must exist). `None` = `./<app>.yaml` if present, otherwise env-only.
    pub path: Option<PathBuf>,
}

impl Source {
    pub fn file(path: impl Into<PathBuf>) -> Self {
        Self {
            path: Some(path.into()),
        }
    }
}

/// Returns the env prefix of an application, e.g. `autoland` → `AUTOLAND_`.
pub fn env_prefix<T: AppConfig>() -> String {
    format!("{}_", T::APP.to_ascii_uppercase().replace('-', "_"))
}

/// Builds the layered [`Figment`] for `T` without extracting it (useful for tests).
pub fn figment<T: AppConfig>(source: &Source) -> Result<Figment, ConfigError> {
    let mut fig = Figment::from(Serialized::defaults(T::default()));

    if let Some(path) = &source.path {
        if !path.exists() {
            return Err(ConfigError::NotFound(path.clone()));
        }
        fig = fig.merge(Yaml::file_exact(path));
    } else {
        let default = PathBuf::from(format!("{}.yaml", T::APP));
        if default.exists() {
            fig = fig.merge(Yaml::file_exact(default));
        }
    }

    let env = Env::prefixed(&env_prefix::<T>())
        .filter(|key| key.as_str().contains("__"))
        .split("__");
    Ok(fig.merge(env))
}

/// Loads, layers and validates the configuration.
pub fn load<T: AppConfig>(source: &Source) -> Result<T, ConfigError> {
    let cfg: T = figment::<T>(source)?.extract().map_err(Box::new)?;
    validate(&cfg)?;
    Ok(cfg)
}

/// Loads a config from a YAML string (env overrides are **not** applied). Used by tests.
pub fn load_str<T: AppConfig>(yaml: &str) -> Result<T, ConfigError> {
    let cfg: T = Figment::from(Serialized::defaults(T::default()))
        .merge(Yaml::string(yaml))
        .extract()
        .map_err(Box::new)?;
    validate(&cfg)?;
    Ok(cfg)
}

/// Runs [`AppConfig::validate`] and returns every problem at once.
pub fn validate<T: AppConfig>(cfg: &T) -> Result<(), ConfigError> {
    let mut v = Validator::default();
    cfg.validate(&mut v);
    v.finish()
}

/// Pretty JSON Schema of `T` (`<app> schema` CLI command, `docs/<app>.schema.json`).
pub fn schema<T: JsonSchema>() -> String {
    let schema = schemars::schema_for!(T);
    let mut out = serde_json::to_string_pretty(&schema).unwrap_or_default();
    out.push('\n');
    out
}

/// Writes the schema to `path` (creating parent directories) or stdout when `None`.
pub fn write_schema<T: JsonSchema>(path: Option<&Path>) -> std::io::Result<()> {
    let schema = schema::<T>();
    if let Some(path) = path {
        if let Some(parent) = path.parent().filter(|p| !p.as_os_str().is_empty()) {
            std::fs::create_dir_all(parent)?;
        }
        std::fs::write(path, schema)
    } else {
        print!("{schema}");
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use serde::Deserialize;

    use super::*;

    #[derive(Debug, Default, Serialize, Deserialize, JsonSchema)]
    #[serde(default, deny_unknown_fields)]
    struct Demo {
        server: DemoServer,
    }

    #[derive(Debug, Serialize, Deserialize, JsonSchema)]
    #[serde(default, deny_unknown_fields)]
    struct DemoServer {
        bind: String,
        workers: u16,
    }

    impl Default for DemoServer {
        fn default() -> Self {
            Self {
                bind: "0.0.0.0:8080".into(),
                workers: 4,
            }
        }
    }

    impl AppConfig for Demo {
        const APP: &'static str = "kronos-demo";

        fn validate(&self, v: &mut Validator) {
            v.section("server", |v| {
                v.check(self.server.workers > 0, "workers", "must be > 0");
            });
        }
    }

    #[test]
    #[allow(clippy::result_large_err)]
    fn layers_defaults_file_and_env() {
        figment::Jail::expect_with(|jail| {
            jail.create_file("demo.yaml", "server:\n  workers: 8\n")?;
            jail.set_env("KRONOS_DEMO_SERVER__BIND", "127.0.0.1:9000");
            jail.set_env("KRONOS_DEMO_SERVICE_HOST", "10.0.0.1"); // k8s service link: ignored
            jail.set_env("KRONOS_DEMO_CONFIG", "demo.yaml"); // ignored
            let cfg: Demo = load(&Source::file("demo.yaml")).map_err(|e| e.to_string())?;
            assert_eq!(cfg.server.workers, 8);
            assert_eq!(cfg.server.bind, "127.0.0.1:9000");
            Ok(())
        });
    }

    #[test]
    fn reports_all_validation_errors() {
        let err = load_str::<Demo>("server:\n  workers: 0\n").unwrap_err();
        assert_eq!(
            err.to_string(),
            "invalid configuration:\n  - server.workers: must be > 0"
        );
    }

    #[test]
    fn rejects_unknown_fields() {
        assert!(matches!(
            load_str::<Demo>("server:\n  wrokers: 2\n"),
            Err(ConfigError::Parse(_))
        ));
    }

    #[test]
    fn missing_explicit_file_is_an_error() {
        assert!(matches!(
            load::<Demo>(&Source::file("/definitely/missing.yaml")),
            Err(ConfigError::NotFound(_))
        ));
    }

    #[test]
    fn schema_is_json() {
        let s = schema::<Demo>();
        assert!(s.contains("\"workers\""));
    }
}
