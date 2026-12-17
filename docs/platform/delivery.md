# Delivery: toolchain, CI, images, Helm

## Toolchain

| Tool | Version source |
| --- | --- |
| Rust | `rust-toolchain.toml` (`channel = "1.100"`), `rust-version` in `[workspace.package]` equal |
| Node | 24 (CI images, `web/Dockerfile`) |
| Helm | 3.17+ |
| Base images | `rust:1.100-bookworm` → `gcr.io/distroless/cc-debian12:nonroot`; `node:24-alpine` → `nginxinc/nginx-unprivileged:1.29-alpine` |

Bump versions in **all** repos at once (template first).

## Kronos dependencies

```toml
# Cargo.toml (workspace.dependencies)
kronos-http = { git = "https://github.com/Aelytud/KronosUI", tag = "v0.11.1" }
```

```json
// web/package.json
"@aelytud/kronos-ui": "https://github.com/Aelytud/KronosUI/releases/download/v0.11.1/aelytud-kronos-ui-0.11.1.tgz"
```

Both are public: builds (CI, Docker) need no registry token.

### Releasing KronosUI

1. Bump the version in `Cargo.toml` (workspace) and `packages/ui/package.json`, merge to `main`.
2. `git tag vX.Y.Z && git push origin vX.Y.Z`. `.github/workflows/release.yml` checks that the
   versions match the tag and attaches the packed `@aelytud/kronos-ui` tarball to the release.
3. In each app: update the `tag` / tarball URL, then `cargo update -p kronos-http` (all kronos-*
   crates follow) and `npm install` in `web/` (writes the tarball's integrity into the lockfile).

### Local work against unreleased KronosUI changes

Temporarily switch to `path = "../KronosUI/crates/<crate>"` and
`file:../../KronosUI/packages/ui/.local-pkgs/…tgz` (`npm run pack:local` in `packages/ui`).
Never commit an app that way: its CI and Docker builds have no `../KronosUI`.

## CI (identical jobs on GitHub Actions and GitLab CI)

| Job | Steps |
| --- | --- |
| `rust` | `cargo fmt --check` · `cargo clippy --workspace --all-targets -- -D warnings` · `cargo test --workspace` · `<app> validate-config` for every `examples/*.yaml` · schema drift (`<app> schema -o docs/<app>.schema.json && git diff --exit-code`) · CRD drift for Kubernetes apps (`<app> crds -o deploy/charts/<app>/crds`) |
| `deny` | `cargo deny check` (shared `deny.toml`: licenses, advisories, sources) |
| `web` | `npm ci` · `npm run check` · `npm run build` · `npm run lint:kronos` |
| `helm` | `helm lint --strict` · `helm template` with ingress/gateway/networkPolicy/serviceMonitor enabled |

The workflow files are identical in every app except `APP` (`env.APP` / `variables.APP`).

Release (`v*` tag, `.github/workflows/release.yml`): multi-arch images `ghcr.io/aelytud/<app>` and `ghcr.io/aelytud/<app>-web`
(tags `X.Y.Z`, `X.Y`, `latest`) and the chart as OCI artifact `oci://ghcr.io/aelytud/charts/<app>`.

## Container images

- Server (`Dockerfile`, identical except `ARG APP`): `cargo build --release --locked` with
  BuildKit cache mounts for the registry and `target/`, copied to
  `gcr.io/distroless/cc-debian12:nonroot` as `/usr/local/bin/app`, runs as `65532:65532`,
  `ENTRYPOINT ["/usr/local/bin/app"]`, `CMD ["serve"]`, `<APP>_CONFIG=/etc/<app>/<app>.yaml`.
  Exposes 8080 (API) and 9090 (admin); Keto also 8081 (stream proxy).
- Web (`web/Dockerfile`, `web/nginx.conf`, identical everywhere): `npm ci` with the npm registry
  `npm ci` (no token needed), `npm run build`, served by
  nginx-unprivileged on 8080 with SPA fallback, long-lived cache for `/_app/immutable`,
  `no-cache` for `index.html`, security headers and `frame-ancestors 'none'`. The script/style
  CSP comes from SvelteKit (`kit.csp`, mode `hash`) as a `<meta>` tag.

## Helm chart

Every chart has the same value structure. Helm values are camelCase; the `config` block is the
application config file verbatim (snake_case).

```yaml
image:      { repository: ghcr.io/aelytud/<app>, tag: "", pullPolicy: IfNotPresent }
webImage:   { repository: ghcr.io/aelytud/<app>-web, tag: "", pullPolicy: IfNotPresent }
imagePullSecrets: []

config: {}            # → ConfigMap → /etc/<app>/<app>.yaml (see docs/configuration.md)
secrets:
  existingSecret: ""  # Secret whose keys are env vars, e.g. <APP>_AUTH__SESSION__SECRET
  values: {}          # inline env secrets (creates a Secret) – development only
extraEnv: []

server:
  replicas: 2
  resources: {}
  nodeSelector: {}
  tolerations: []
  affinity: {}
  strategy: {}           # e.g. { type: Recreate } with a ReadWriteOnce volume
  extraVolumes: []       # rendered with `tpl`: names may use '{{ include "app.fullname" . }}'
  extraVolumeMounts: []
web:     { replicas: 2, resources: {}, nodeSelector: {}, tolerations: [], affinity: {} }
serviceAccount: { create: true, name: "", annotations: {}, automountToken: false }

ingress:    { enabled: false, className: "", annotations: {}, host: "", tls: [] }
gatewayApi: { enabled: false, parentRefs: [], host: "" }
networkPolicy:
  enabled: false
  ingressNamespaceSelector: {}     # where the ingress controller / gateway runs
  ingressPodSelector: {}
  monitoringNamespaceSelector: {}  # Prometheus → admin port 9090
  extraEgress: []                  # app specific (identity provider, external APIs)
metrics:    { serviceMonitor: { enabled: false, interval: 30s, labels: {} } }
```

Pod defaults (not configurable away): `runAsNonRoot`, `readOnlyRootFilesystem`,
`allowPrivilegeEscalation: false`, `capabilities.drop: [ALL]`, `seccompProfile: RuntimeDefault`,
a ServiceAccount token only when the app talks to the Kubernetes API
(`serviceAccount.automountToken: true`),
`enableServiceLinks: false`, liveness `/healthz` + readiness `/readyz` on the admin port,
checksum annotation of the ConfigMap for rollouts, `terminationGracePeriodSeconds: 30`.

Templates are app-neutral (helpers are named `app.*`, names come from `.Chart.Name`), so they
are copied unchanged from `template/deploy/charts/<app>/templates`: `_helpers.tpl`, `configmap.yaml`, `secret.yaml`, `serviceaccount.yaml`,
`deployment-server.yaml`, `deployment-web.yaml`, `service-server.yaml`, `service-web.yaml`,
`ingress.yaml`, `httproute.yaml`, `networkpolicy.yaml`, `servicemonitor.yaml`, `NOTES.txt`
(+ app specific, e.g. Halcyon: `rbac.yaml` for the games namespace; Homemanager: `pvc-home.yaml`
mounted through `server.extraVolumes`; Keto: `rbac.yaml`, `namespaces.yaml`, one deployment per
role through the `app.backendDeployment` helper, CRDs in `crds/`).

Routing: `/api` → server:8080, `/` → web:8080, on the same host (same-origin, no CORS).
