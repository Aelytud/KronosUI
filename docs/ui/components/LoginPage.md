# LoginPage

The standard sign-in page of every Kronos app (`src/routes/login/+page.svelte`).

```svelte
<LoginPage {session} appName="Keto" />
```

- Reads `GET /api/v1/auth/config` and renders only what the server enables: username/password
  for local accounts, one button per OIDC provider, a dev shortcut, and a hint for forward-auth
  (Authentik outpost) setups, where the outpost signs the user in before the app is reached.
- Honours `?return_to=` (same-origin paths only) and maps `?error=` codes from the OIDC callback
  (`oidc_denied`, `oidc_expired`, …) and `ApiError` codes (`invalid_credentials`, `rate_limited`)
  to plain sentences.
- Props: `session` (from `createSession(api)`), `appName`, optional `wallpaper` and `helpUrl`.
- Render it **outside** `KronosShell`: the root layout checks `page.url.pathname.startsWith('/login')`
  and renders the page bare.
