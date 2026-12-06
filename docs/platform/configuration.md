# Configuration

## Rules

1. **One file per app**: `<app>.yaml`, keys in `snake_case`.
   Path: `--config <file>` or `<APP>_CONFIG`; default `./<app>.yaml` if it exists. In containers
   the chart mounts it at `/etc/<app>/<app>.yaml`.
2. **Layering** (later wins): struct defaults → YAML file → environment.
3. **Environment overrides** use `<APP>_<SECTION>__<KEY>` – a **double underscore** separates
   nesting levels, a single underscore stays part of the key:

   | Env | Config key |
   | --- | --- |
   | `HALCYON_SERVER__PUBLIC_URL` | `server.public_url` |
   | `HALCYON_AUTH__SESSION__SECRET` | `auth.session.secret` |
   | `HALCYON_DATABASE__URL` | `database.url` |
   | `HALCYON_AUTH__OIDC__CLIENT_SECRET` | `auth.oidc.client_secret` |

   Variables without `__` are ignored (Kubernetes service links such as `HALCYON_SERVICE_HOST`
   can never break the config). Lists can be given as `[a,b]`.
4. **Secrets never go into the YAML file** (and never into a ConfigMap). They come from a
   Kubernetes Secret via env: session secret, OIDC client secret, database URL, proxy shared
   secret, API tokens of upstream systems.
5. **Strict parsing**: every struct uses `#[serde(default, deny_unknown_fields)]`, so typos fail
   loudly.
6. **Validation** runs after loading; all problems are listed at once with their path
   (`auth.oidc.issuer_url: required`). The process exits with code 1.
7. **Schema**: `<app> schema --output docs/<app>.schema.json`; CI fails if it is stale. Editors
   use it via `# yaml-language-server: $schema=../docs/<app>.schema.json`.
8. **Hot reload** (optional, feature `reload`) only for app content that changes at runtime
   (Autoland portal entries, Homemanager automations). Server, auth and database settings require
   a restart.

## Standard sections

```yaml
server:
  bind: 0.0.0.0:8080
  admin_bind: 0.0.0.0:9090        # /healthz /readyz /metrics, never exposed via Ingress
  public_url: https://app.example.com
  cors_allowed_origins: []        # empty = same-origin only (recommended)
  trusted_proxies: [10.42.0.0/16] # whose X-Forwarded-For is believed
  request_timeout_secs: 30
  body_limit_bytes: 2097152
  shutdown_grace_secs: 20

telemetry:
  log_level: info                 # RUST_LOG overrides
  log_format: auto                # auto | pretty | json

auth:                             # see authentication.md
  session: { cookie_name: session, secure: true, ttl_secs: 28800, max_lifetime_secs: 604800 }
  roles: { admin: ["authentik Admins"] }
  oidc: { enabled: false }
  forward_auth: { enabled: false }
  local: { enabled: false }
  dev: { enabled: false }

database:                         # only apps with a database
  max_connections: 10
  run_migrations: true            # url via <APP>_DATABASE__URL
```

App specific sections follow after these, named after the domain (`portal`, `templates`,
`bridges`, `workspaces`, …).

## Example files

`examples/<app>.yaml` (production-like, secrets as env placeholders in comments) and
`examples/<app>.dev.yaml` (`auth.dev.enabled: true`, `session.secure: false`, local URLs).
CI runs `<app> validate-config --config` on every example.
