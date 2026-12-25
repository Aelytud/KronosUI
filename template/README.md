# {{app_title}}

{{description}}

Built on the [Kronos platform](https://github.com/Aelytud/KronosUI/tree/main/docs/platform):
Rust (axum) API with the shared `kronos-*` crates, SvelteKit SPA with `@aelytud/kronos-ui`,
Helm chart, GitHub Actions and GitLab CI.

## Architecture

```text
crates/{{app}}-core     Config (+ validation, JSON Schema) and domain types
crates/{{app}}-server   /api/v1 routes
crates/{{app}}-cli      the `{{app}}` binary (serve | validate-config | schema | hash-password)
web/                    SvelteKit SPA
deploy/charts/{{app}}   Helm chart
examples/               {{app}}*.yaml
docs/                   architecture, configuration, deployment, development, {{app}}.schema.json
```

## Quick start

```bash
cargo run --bin {{app}} -- serve --config examples/{{app}}.dev.yaml   # API :8080, admin :9090
(cd web && npm install && npm run dev)                                # http://localhost:5173
```

## Configuration

One file, `{{app}}.yaml` (snake_case, schema in [docs/{{app}}.schema.json](docs/{{app}}.schema.json)),
secrets via `{{app | upcase}}_<SECTION>__<KEY>` environment variables. See [docs/configuration.md](docs/configuration.md).

## Deployment

Helm chart `oci://ghcr.io/aelytud/charts/{{app}}`; images `ghcr.io/aelytud/{{app}}` and
`ghcr.io/aelytud/{{app}}-web`. See [docs/deployment.md](docs/deployment.md).

## Documentation

- [Architecture](docs/architecture.md)
- [Configuration](docs/configuration.md)
- [Deployment](docs/deployment.md)
- [Development](docs/development.md)

## License

PolyForm Noncommercial 1.0.0: free to use, not for commercial purposes
