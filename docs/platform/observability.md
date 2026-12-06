# Observability & operations

## Ports

| Port | Listener | Content | Exposed via |
| --- | --- | --- | --- |
| 8080 | `server.bind` | `/api/v1/…` | Service + Ingress/HTTPRoute |
| 9090 | `server.admin_bind` | `/healthz`, `/readyz`, `/metrics` | Service (ClusterIP) for probes + ServiceMonitor only |
| 8080 | web container | SPA (nginx) | Ingress/HTTPRoute `/` |

## Health

- `GET /healthz` – liveness: 200 while the process serves requests.
- `GET /readyz` – readiness: 200 only if all registered checks pass (`database`, `kubernetes`,
  upstreams that are *required*) and the instance is not draining; 503 + JSON report otherwise.
- Register checks with `server.health().add_check(name, || async { … })`; each has a 3 s timeout.

## Shutdown

SIGTERM → `/readyz` turns 503 (drain) → new connections refused → in-flight requests finish
within `server.shutdown_grace_secs` → background tasks observe `shutdown.cancelled()` → exit 0.
Helm sets `terminationGracePeriodSeconds` = grace + 10.

## Logs

- `tracing` everywhere; never `println!` outside CLI output.
- Format `auto`: pretty on a TTY, JSON lines in containers. `RUST_LOG` overrides
  `telemetry.log_level`.
- Every request has a span with `method`, `path`, `request_id` (`x-request-id`, generated if
  missing, echoed in the response).
- Levels: `error` = needs a human, `warn` = degraded/rejected security-relevant events
  (untrusted forward-auth peer, rate limit), `info` = lifecycle and business events (login,
  create/delete), `debug` = diagnostics. Never log secrets, tokens, passwords or full cookies.

## Metrics

Prometheus text format on `admin_bind/metrics`.

- Built in: `http_requests_total{method,route,status}`,
  `http_request_duration_seconds{method,route,status}` (route = template, e.g.
  `/api/v1/servers/{id}`).
- App metrics: `metrics::counter!/gauge!/histogram!` with the app prefix
  (`halcyon_servers_running`, `keto_reconcile_errors_total`), base units (`_seconds`, `_bytes`),
  `_total` for counters, bounded label values only.
