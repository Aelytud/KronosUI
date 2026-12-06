# Architecture

Platform concerns (HTTP stack, auth, config loading, telemetry, error format) come from the
shared Kronos crates; see
[KronosUI/docs/platform](https://github.com/Aelytud/KronosUI/tree/main/docs/platform).

```
             ┌──────────── ingress (same host) ─────────────┐
   browser ──┤  /api/*  → {{app}} (server :8080)            │
             │  /*      → {{app}}-web (nginx :8080, SPA)     │
             └──────────────────────────────────────────────┘
   Prometheus ──► {{app}} :9090 /metrics, kubelet ──► :9090 /healthz /readyz
```

## Crates

| Crate | Responsibility |
| --- | --- |
| `{{app}}-core` | `Config` (platform sections + app sections), validation, schema, domain types |
| `{{app}}-server` | `/api/v1` routes, `AppState`, domain error → `ApiError` mapping |
| `{{app}}-cli` | `{{app}}` binary: startup sequence, subcommands |

## HTTP API

Platform endpoints (`/api/v1/auth/*`) and the problem+json error format are described in
[KronosUI/docs/platform/api.md](https://github.com/Aelytud/KronosUI/blob/main/docs/platform/api.md).

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/greeting` | Example endpoint (replace) |
