# Kronos Platform Standards

Every Aelytud application (Autoland, Halcyon-Panel, Homemanager, Keto-Workspace, and every
future app) is built from the same stack, the same building blocks and the same conventions.
This directory is the single source of truth. When an app deviates, the app is wrong – or this
document gets updated first.

| Document | Covers |
| --- | --- |
| [repository-layout.md](repository-layout.md) | Folder structure, crate split, naming |
| [backend.md](backend.md) | Rust stack, `kronos-*` crates, startup sequence, CLI |
| [configuration.md](configuration.md) | One YAML file, env overrides, validation, schema |
| [authentication.md](authentication.md) | OIDC, Authentik forward auth, local accounts, roles, sessions |
| [api.md](api.md) | URL layout, JSON conventions, RFC 9457 errors, auth endpoints |
| [observability.md](observability.md) | Logs, metrics, health/readiness, ports |
| [frontend.md](frontend.md) | SvelteKit SPA layout, API client, session, login |
| [delivery.md](delivery.md) | Toolchain, CI, container images, Helm charts, releases |

Start a new app from [`template/`](../../template), never from scratch:

```bash
cargo generate --git https://github.com/Aelytud/KronosUI template --name <app>
# without cargo-generate / against a local checkout:
python3 KronosUI/template/render-check.py ./<app> --app <app> [--local]
```

## Stack at a glance

| Layer | Choice |
| --- | --- |
| Backend | Rust (edition 2024, toolchain pinned in `rust-toolchain.toml`), Tokio, axum 0.8, tower-http |
| Shared backend crates | `kronos-telemetry`, `kronos-config`, `kronos-http`, `kronos-auth`, `kronos-db` (this repo, `crates/`) |
| Database (if needed) | PostgreSQL via sqlx, migrations in `migrations/` |
| Kubernetes (if needed) | kube-rs + k8s-openapi |
| Frontend | SvelteKit 2 static SPA, Svelte 5 runes, Tailwind 4, `@aelytud/kronos-ui` (this repo, `packages/ui`) |
| Identity | Authentik (OIDC provider and/or proxy outpost), local accounts as fallback |
| Delivery | distroless server image, nginx-unprivileged web image, Helm chart, GitHub Actions + GitLab CI |

## Principles

1. **Secure by default.** Fail closed (forward auth without trusted proxies is a config error),
   secrets only via env/Secrets, `__Host-` cookies, same-origin guard, no internal errors leaked.
2. **One way to do it.** Shared concerns live in `kronos-*` / `kronos-ui`; apps contain domain
   logic only. Copy-paste between apps is a bug – move it here.
3. **Libraries over hand-rolled code** for anything security relevant (`openidconnect`,
   `argon2`, `aes-gcm`, `hkdf`, `governor`, `tower-http`).
4. **Config is data, validated up front.** The process refuses to start with an invalid config and
   reports all problems at once.
5. **Operable.** Structured logs, Prometheus metrics, health/readiness on a separate admin port,
   graceful shutdown on SIGTERM.
