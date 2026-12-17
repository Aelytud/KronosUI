# Backend

## Shared crates

| Crate | Provides |
| --- | --- |
| `kronos-telemetry` | `TelemetryConfig`, `init_tracing`, `init_metrics` |
| `kronos-config` | `AppConfig` trait, layered `load`, `Validator`, `schema`; feature `reload` for hot reload |
| `kronos-http` | `ServerConfig`, `Server` (middleware stack + admin listener; `serve_admin` for processes without an API), `ApiError` (RFC 9457), `Json`/`Query`/`Path`, `ClientIp`, `Health`, `shutdown_token`, `CancellationToken` |
| `kronos-auth` | `AuthConfig`, `Auth` (OIDC, forward auth, local, API tokens, dev), `Principal`, `Admin`, `/api/v1/auth/*`; `Auth::layer` / `Auth::authenticate` / `is_auth_cookie` / `identity_headers` for reverse proxies |
| `kronos-db` | `DatabaseConfig`, `connect`, `migrate`, `register_health` |

Dependency (until the crates are published from a tagged release, see delivery.md):

```toml
[workspace.dependencies]
kronos-http = { git = "https://github.com/Aelytud/KronosUI", tag = "v0.11.0" }
```

## Config struct

```rust
#[derive(Debug, Default, Serialize, Deserialize, JsonSchema)]
#[serde(default, deny_unknown_fields)]
pub struct Config {
    pub server: kronos_http::ServerConfig,
    pub auth: kronos_auth::AuthConfig,
    pub telemetry: kronos_telemetry::TelemetryConfig,
    pub database: kronos_db::DatabaseConfig,   // only with a database
    // app sections …
}

impl kronos_config::AppConfig for Config {
    const APP: &'static str = "halcyon";
    fn validate(&self, v: &mut Validator) {
        v.section("server", |v| self.server.validate(v));
        v.section("auth", |v| self.auth.validate(v, self.server.public_url.is_some()));
        v.section("database", |v| self.database.validate(v, true));
        // app rules …
    }
}
```

The struct lives in `<app>-core` (`config.rs`).

## Startup sequence (`<app>-cli`, `serve`)

```rust
let cfg: Config = kronos_config::load(&Source { path: cli.config })?;
kronos_telemetry::init_tracing(Config::APP, &cfg.telemetry)?;
let metrics = kronos_telemetry::init_metrics()?;
let shutdown = kronos_http::shutdown_token();

let server = kronos_http::Server::new(cfg.server.clone()).with_metrics(metrics);
let pool = kronos_db::connect(&cfg.database).await?;                 // if DB
kronos_db::migrate(&pool, &sqlx::migrate!("../../migrations"), &cfg.database).await?;
kronos_db::register_health(server.health(), pool.clone());

let auth = kronos_auth::Auth::builder(cfg.auth.clone(), &cfg.server)
    .user_store(Arc::new(PgUserStore::new(pool.clone())))            // optional
    .build()?;

// background tasks get `shutdown.clone()` and stop on `shutdown.cancelled()`
let api = <app>_server::router(state);
server.serve(auth.install(api), shutdown).await
```

## CLI

Every binary is built with `clap` (derive) and offers at least:

| Command | Purpose |
| --- | --- |
| `<app> serve` | run the service(s) (default for the container `CMD`) |
| `<app> validate-config [--config <file>]` | load + validate, exit 1 on problems (CI, pre-deploy) |
| `<app> schema [--output <file>]` | JSON Schema of the config (`docs/<app>.schema.json`) |
| `<app> hash-password` | argon2id hash for `auth.local.users` (reads the password from stdin) |

`--config` / `<APP>_CONFIG` is a global flag. Apps with several services add one subcommand per
role (`keto serve | operator | proxy | all`). All roles read the same config file; every process
runs exactly one admin listener (`Server::serve` with the API, `Server::serve_admin` without), and
the roles run in a `JoinSet` that cancels the others when one stops.

## Code conventions

- Errors: domain crates define `thiserror` enums; the server crate maps them to `ApiError`
  (`impl From<DomainError> for ApiError`). `anyhow` only in binaries and for internal errors.
- Handlers return `ApiResult<Json<T>>` (`kronos_http::Json`, not `axum::Json`).
- State: one `AppState` (`Clone`, `Arc` inside) per app in `<app>-server/src/state.rs`.
- Routes: one module per resource in `<app>-server/src/routes/<resource>.rs`, assembled in
  `routes/mod.rs` → `pub fn router(state) -> Router`.
- Lints: `[workspace.lints]` from the template (`unsafe_code = "forbid"`,
  `unused_qualifications`, clippy `pedantic` + `unwrap_used`; allowed: `module_name_repetitions`,
  `missing_errors_doc`, `missing_panics_doc`, `must_use_candidate`, `cast_precision_loss`,
  `too_many_lines`, `similar_names`, `unused_async_trait_impl`). Test files start with
  `#![allow(clippy::unwrap_used)]`. CI runs `cargo clippy --all-targets -- -D warnings`.
- Tests: unit tests next to the code, HTTP tests in `<app>-server/tests/` using
  `tower::ServiceExt::oneshot` against `Server::app(...)`.
- Async traits: native `async fn` in traits where possible, `async-trait` only for `dyn` use.
