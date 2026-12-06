# Development

Requirements: the Rust toolchain from `rust-toolchain.toml` (rustup installs it) and Node 24.

```bash
cargo run --bin {{app}} -- serve --config examples/{{app}}.dev.yaml   # API :8080, admin :9090
(cd web && npm install && npm run dev)                                # http://localhost:5173
```

`{{app}}.dev.yaml` enables `auth.dev`: every request is the user `alex` (groups `users`,
`admins`). The Vite dev server proxies `/api` to `127.0.0.1:8080`.

## Checks (same as CI)

```bash
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo run --bin {{app}} -- schema --output docs/{{app}}.schema.json   # commit when changed
(cd web && npm run check && npm run lint:kronos && npm run build)
helm lint --strict deploy/charts/{{app}}
```

## Adding things

- Domain types and config sections → `crates/{{app}}-core`; validation in `AppConfig::validate`.
- Endpoints → `crates/{{app}}-server/src/routes/<resource>.rs`, registered in `routes/mod.rs`;
  errors via `AppError` → `ApiError` (`src/error.rs`).
- Database → enable `kronos-db` in `Cargo.toml`, `database` in `Config`, `migrations/`
  (see the comments in `{{app}}-cli/src/main.rs`).
- UI → `web/src/lib/api/<resource>.ts`, `lib/types/<resource>.ts`, `routes/<area>/+page.svelte`.
