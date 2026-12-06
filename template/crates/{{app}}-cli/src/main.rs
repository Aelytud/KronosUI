use std::io::BufRead as _;
use std::path::PathBuf;
use std::sync::Arc;

use anyhow::Context as _;
use clap::{Parser, Subcommand};
use kronos_config::{AppConfig as _, Source};

use {{app}}_core::Config;
use {{app}}_server::AppState;

#[derive(Debug, Parser)]
#[command(name = "{{app}}", version, about = "{{app_title}} – {{description}}")]
struct Cli {
    /// Path to `{{app}}.yaml` (default: `./{{app}}.yaml` if present).
    #[arg(long, short, env = "{{app | upcase}}_CONFIG", global = true)]
    config: Option<PathBuf>,

    #[command(subcommand)]
    command: Commands,
}

#[derive(Debug, Subcommand)]
enum Commands {
    /// Run the API server (API on `server.bind`, health + metrics on `server.admin_bind`).
    Serve,
    /// Load and validate the configuration (including environment overrides).
    ValidateConfig,
    /// Print or write the JSON Schema of `{{app}}.yaml`.
    Schema {
        #[arg(long, short)]
        output: Option<PathBuf>,
    },
    /// Read a password from stdin and print its argon2id hash for `auth.local.users`.
    HashPassword,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let cli = Cli::parse();
    let source = Source {
        path: cli.config.clone(),
    };

    match cli.command {
        Commands::Schema { output } => {
            kronos_config::write_schema::<Config>(output.as_deref())?;
            Ok(())
        }
        Commands::HashPassword => {
            let mut line = String::new();
            std::io::stdin().lock().read_line(&mut line)?;
            let password = line.trim_end_matches(['\r', '\n']);
            anyhow::ensure!(!password.is_empty(), "empty password");
            println!("{}", kronos_auth::hash_password(password)?);
            Ok(())
        }
        Commands::ValidateConfig => {
            kronos_config::load::<Config>(&source)?;
            println!("configuration is valid");
            Ok(())
        }
        Commands::Serve => serve(source).await,
    }
}

async fn serve(source: Source) -> anyhow::Result<()> {
    let cfg: Config = kronos_config::load(&source)?;
    kronos_telemetry::init_tracing(Config::APP, &cfg.telemetry)?;
    let metrics = kronos_telemetry::init_metrics()?;
    let shutdown = kronos_http::shutdown_token();

    let server = kronos_http::Server::new(cfg.server.clone()).with_metrics(metrics);
    // With PostgreSQL (kronos-db):
    //   let pool = kronos_db::connect(&cfg.database).await?;
    //   kronos_db::migrate(&pool, &sqlx::migrate!("../../migrations"), &cfg.database).await?;
    //   kronos_db::register_health(server.health(), pool.clone());

    let auth = kronos_auth::Auth::builder(cfg.auth.clone(), &cfg.server)
        .build()
        .context("failed to initialize authentication")?;
    let state = AppState::new(Arc::new(cfg));

    server
        .serve(auth.install({{app}}_server::router(state)), shutdown)
        .await
}
