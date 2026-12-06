use kronos_auth::AuthConfig;
use kronos_config::Validator;
use kronos_http::ServerConfig;
use kronos_telemetry::TelemetryConfig;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// Root configuration (`{{app}}.yaml`). See `docs/configuration.md`.
#[derive(Debug, Clone, Default, Serialize, Deserialize, JsonSchema, PartialEq)]
#[serde(default, deny_unknown_fields)]
pub struct Config {
    pub server: ServerConfig,
    pub auth: AuthConfig,
    pub telemetry: TelemetryConfig,
    // pub database: kronos_db::DatabaseConfig,   // with PostgreSQL
    /// Example app section – replace with the real domain settings.
    pub greeting: GreetingConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize, JsonSchema, PartialEq, Eq)]
#[serde(default, deny_unknown_fields)]
pub struct GreetingConfig {
    /// Greeting template; `{name}` is replaced with the user's display name.
    pub template: String,
}

impl Default for GreetingConfig {
    fn default() -> Self {
        Self {
            template: "Hello, {name}!".to_string(),
        }
    }
}

impl kronos_config::AppConfig for Config {
    const APP: &'static str = "{{app}}";

    fn validate(&self, v: &mut Validator) {
        v.section("server", |v| self.server.validate(v));
        v.section("auth", |v| {
            self.auth.validate(v, self.server.public_url.is_some());
        });
        v.section("greeting", |v| {
            v.check(
                self.greeting.template.contains("{name}"),
                "template",
                "must contain the {name} placeholder",
            );
        });
    }
}
