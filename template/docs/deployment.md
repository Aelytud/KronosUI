# Deployment

The Helm chart in [`deploy/charts/{{app}}`](../deploy/charts/{{app}}) follows the shared Kronos
layout ([KronosUI/docs/platform/delivery.md](https://github.com/Aelytud/KronosUI/blob/main/docs/platform/delivery.md)).

```bash
kubectl create namespace {{app}}
kubectl -n {{app}} create secret generic {{app}}-env \
  --from-literal={{app | upcase}}_AUTH__SESSION__SECRET="$(openssl rand -base64 48)" \
  --from-literal={{app | upcase}}_AUTH__OIDC__CLIENT_SECRET=…
helm install {{app}} oci://ghcr.io/aelytud/charts/{{app}} -n {{app}} \
  --set secrets.existingSecret={{app}}-env -f values.yaml
```

`config:` in the values is rendered verbatim to `/etc/{{app}}/{{app}}.yaml`. Routing: `/api/` →
server, `/` → web, on the same host.

## Authentik

Generic setup (OIDC provider, proxy outpost, group → role mapping):
[KronosUI/docs/platform/authentication.md](https://github.com/Aelytud/KronosUI/blob/main/docs/platform/authentication.md).
OIDC redirect URI: `https://{{app}}.example.com/api/v1/auth/oidc/callback`.

## Sessions

Sessions are stateless (encrypted cookie); all replicas need the same
`{{app | upcase}}_AUTH__SESSION__SECRET`. Rotating it signs everyone out.
