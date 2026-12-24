# Authentication & authorization

All apps use `kronos-auth`. Several methods can be enabled at the same time.

| Method | When | How |
| --- | --- | --- |
| `oidc` | Authentik (or any OIDC IdP) is available and the app is reached directly | Authorization Code + PKCE (`openidconnect`), nonce + state, ID token verified, groups from the `groups` claim (userinfo fallback) |
| `forward_auth` | App sits behind the Authentik **proxy outpost** (forward auth / ingress auth) | `X-authentik-*` headers, accepted **only** from `trusted_proxies` (+ optional shared secret) |
| `local` | No IdP, or break-glass admin access | argon2id hashes, timing-safe unknown-user handling, rate limit per IP and per IP+user |
| API tokens | Scripts, CLIs, integrations | `Authorization: Bearer kt_…`, SHA-256 hash stored by the app (optional, app implements `ApiTokenVerifier`) |
| `dev` | Local development only | every request is a fixed user; logs a warning at startup |

Per request the principal is resolved in this order: session cookie → bearer token →
forward-auth headers → dev user. Forward-auth headers from an untrusted peer are rejected with
401 (never silently ignored).

## Principal

```json
{ "subject": "f3a…", "username": "elia", "displayName": "Elia", "email": "…",
  "groups": ["authentik Admins"], "roles": ["admin"], "method": "oidc" }
```

- `subject` is stable per user. Authentik's OIDC `sub` (hashed user id) equals the outpost's
  `X-authentik-uid`, so OIDC and forward auth map to the same user. Local accounts use
  `local:<username>`.
- **Roles** are application-defined and derived from groups via `auth.roles`
  (`admin: ["authentik Admins"]`). Code checks roles, never group names:
  `Admin` extractor, `principal.require_role("operator")?`.
- Apps that need users in their database (RBAC, ownership) upsert them on first sight keyed by
  `subject`.

## Sessions

Stateless, encrypted cookies – no session store, works with any number of replicas:

- AES-256-GCM, key derived with HKDF-SHA256 from `auth.session.secret` (≥ 32 chars,
  `openssl rand -base64 48`). Rotating the secret logs everybody out.
- `HttpOnly; Secure; SameSite=Lax; Path=/`, name prefixed with `__Host-` (host-only, cannot be
  set by sub-domains).
- Idle timeout `ttl_secs` (8 h, sliding renewal), absolute lifetime `max_lifetime_secs` (7 d).
- With `oidc.keep_tokens: true` the access/refresh tokens are kept in the (chunked) cookie and
  refreshed automatically; the handler reads them via the `OidcAccessToken` extension. A failed
  refresh ends the session.
- CSRF: `SameSite=Lax` **plus** the same-origin guard of `kronos-http` (state-changing requests
  with cookies must carry a matching `Origin`).

## Endpoints

| Method | Path | |
| --- | --- | --- |
| GET | `/api/v1/auth/config` | `{ methods: [{kind:"oidc",displayName,loginUrl}, {kind:"local"}, …] }` |
| GET | `/api/v1/auth/me` | principal or 401 |
| POST | `/api/v1/auth/login` | `{username,password}` → principal + cookie; 401 `invalid_credentials`, 429 `rate_limited` |
| POST | `/api/v1/auth/logout` | clears the cookie → `{ redirectUrl }` (IdP end-session or outpost sign-out) |
| GET | `/api/v1/auth/oidc/login?return_to=/path` | redirect to the IdP |
| GET | `/api/v1/auth/oidc/callback` | redirect to `return_to`, or `/login?error=<code>` |

`return_to` must be a same-origin relative path (open-redirect safe).

## Authentik setup

### A) OIDC provider (app handles login)

1. *Applications → Providers → Create → OAuth2/OpenID Provider*: confidential client,
   redirect URI `https://<app-host>/api/v1/auth/oidc/callback`, signing key set, scopes
   `openid profile email` + a `groups` scope mapping (`return [g.name for g in request.user.ak_groups.all()]`).
2. *Applications → Create* and bind the provider; restrict access with policies if needed.
3. Config:
   ```yaml
   server: { public_url: https://<app-host> }
   auth:
     roles: { admin: ["authentik Admins"] }
     oidc:
       enabled: true
       issuer_url: https://auth.example.com/application/o/<slug>/
       client_id: <client id>
       scopes: [openid, profile, email, groups]
       end_session_url: https://auth.example.com/application/o/<slug>/end-session/
   ```
   Secrets: `<APP>_AUTH__OIDC__CLIENT_SECRET`, `<APP>_AUTH__SESSION__SECRET`.

#### People and groups for the access pages

With `rbac.directory.enabled: true` the app signs in itself (client credentials grant) and reads everybody the provider
knows, so rights can be given before somebody signed in. `GET /api/v1/rbac/directory` returns it to people who may read
or manage access; `AccessManager` and `PeoplePicker` use it. Without a directory names are typed in.

Authentik needs, for the provider of the app:

- the grant type `client_credentials`;
- a scope mapping with the scope `directory` that returns the claim `directory`:
  `{"users": [{"uid", "username", "name", "email", "groups", "access"}], "groups": ["..."]}`, where `access` says whether
  the person may open the app. Answer only the service user `ak-<provider>-client_credentials`, never a person;
- this service user as a member of a group that may open the application.

### B) Proxy outpost / forward auth (Authentik in front of the app)

1. *Providers → Create → Proxy Provider* in **Forward auth (single application)** mode for
   `https://<app-host>`; create the application; add it to the (embedded or deployed) outpost.
2. Ingress: configure forward auth to the outpost (`nginx.ingress.kubernetes.io/auth-url`,
   Traefik `forwardAuth`, Envoy Gateway `SecurityPolicy`, …) and pass the `X-authentik-*`
   response headers upstream.
3. Config:
   ```yaml
   auth:
     roles: { admin: ["authentik Admins"] }
     forward_auth:
       enabled: true
       trusted_proxies: [10.42.0.0/16]  # pod CIDR of the ingress controller / outpost
   ```
   Optional defence in depth: inject a static header at the ingress and set
   `forward_auth.shared_secret` (`<APP>_AUTH__FORWARD_AUTH__SHARED_SECRET`).
4. Restrict the app's NetworkPolicy so only the ingress/outpost can reach port 8080.

### C) Local accounts (no Authentik / break-glass)

```yaml
auth:
  roles: { admin: [admins] }
  local:
    enabled: true
    users:
      - username: admin
        password_hash: "$argon2id$v=19$m=19456,t=2,p=1$…"   # `<app> hash-password`
        groups: [admins]
```

Apps with a database replace the static list by their own `UserStore` (users table with
argon2id hashes, admin UI for management, bootstrap admin from env on first start).
