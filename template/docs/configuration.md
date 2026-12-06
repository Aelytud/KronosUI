# Configuration

{{app_title}} reads one YAML file, `{{app}}.yaml`. The location comes from `--config` or
`{{app | upcase}}_CONFIG` (the Helm chart sets `/etc/{{app}}/{{app}}.yaml`). The JSON Schema is
[`{{app}}.schema.json`]({{app}}.schema.json).

The platform sections `server`, `auth` and `telemetry`, the environment overrides
(`{{app | upcase}}_<SECTION>__<KEY>`) and the validation rules are shared by every Kronos app:
[KronosUI/docs/platform/configuration.md](https://github.com/Aelytud/KronosUI/blob/main/docs/platform/configuration.md),
[authentication.md](https://github.com/Aelytud/KronosUI/blob/main/docs/platform/authentication.md).

```bash
{{app}} validate-config --config examples/{{app}}.yaml
{{app}} schema --output docs/{{app}}.schema.json
```

## Examples

| File | Use |
| --- | --- |
| [`examples/{{app}}.yaml`](../examples/{{app}}.yaml) | Production: Authentik OIDC |
| [`examples/{{app}}.forward-auth.yaml`](../examples/{{app}}.forward-auth.yaml) | Behind the Authentik proxy outpost |
| [`examples/{{app}}.dev.yaml`](../examples/{{app}}.dev.yaml) | Local development without an IdP |

## Secrets (environment only)

| Variable | When |
| --- | --- |
| `{{app | upcase}}_AUTH__SESSION__SECRET` | OIDC or local accounts (≥ 32 chars, `openssl rand -base64 48`) |
| `{{app | upcase}}_AUTH__OIDC__CLIENT_SECRET` | OIDC with a confidential client |
| `{{app | upcase}}_AUTH__FORWARD_AUTH__SHARED_SECRET` | optional, forward auth defence in depth |

## App sections

| Section | Content |
| --- | --- |
| `greeting` | `template` (must contain `{name}`) – example, replace |
