# Frontend

Every app has a SvelteKit 2 static SPA in `web/`, built with `@aelytud/kronos-ui`.

## Layout

```
web/
├── package.json            # name: <app>-web; scripts: dev, build, preview, check, lint:kronos
├── svelte.config.js        # adapter-static (fallback: index.html), kit.csp mode 'hash'
├── vite.config.ts          # tailwind + sveltekit; dev proxy /api → http://127.0.0.1:8080
├── tsconfig.json
├── Dockerfile, nginx.conf  # identical in every app
├── static/
│   └── theme-init.js       # sets data-theme before first paint (external file: no inline script, strict CSP)
└── src/
    ├── app.html, app.css   # app.html loads %sveltekit.assets%/theme-init.js; app.css imports kronos-ui + tailwind
    ├── lib/
    │   ├── api/
    │   │   ├── client.ts       # export const api = createApiClient();
    │   │   └── <resource>.ts   # typed functions per resource: listServers(), createServer(…)
    │   ├── types/
    │   │   └── <resource>.ts   # DTO types mirroring the API (camelCase)
    │   ├── state/
    │   │   ├── session.svelte.ts   # export const session = createSession(api);
    │   │   └── <feature>.svelte.ts # runes-based stores
    │   └── components/         # app-specific components (generic ones belong in kronos-ui)
    └── routes/
        ├── +layout.ts          # export const ssr = false; export const prerender = false;
        ├── +layout.svelte      # session.load(); /login rendered bare, everything else in KronosShell
        ├── login/+page.svelte  # <LoginPage {session} appName="…" />
        └── <area>/…/+page.svelte
```

## Rules

- **All HTTP goes through `api`** (`createApiClient` from kronos-ui). No raw `fetch` in
  components. Errors are `ApiError` (`status`, `code`, `detail`, `errors[]`); show them with
  `errorMessage(err)` / `ErrorState` / toasts; map form errors with `err.fieldError('name')`.
- **Session** comes from `createSession(api)`; role checks use `session.isAdmin` /
  `session.hasRole('…')` (purely cosmetic – the server enforces). The shell gets
  `principal={session.shellPrincipal}`; sign-out is `session.logout()` (hidden for `dev`).
  App data about the user (quota, preferences) lives in its own endpoint, never in a custom `/me`.
- **CSP**: no inline scripts or `on*` attributes. `kit.csp` comes from `kronosCsp()`
  (`@aelytud/kronos-ui/csp`), which covers what the kit needs, e.g. profile pictures from Gravatar; pass
  additional sources only for real needs (Keto: stream iframes) and comment why.
- **Components** come from the kit. What two apps could need is built there, not in an app; `kronos-lint` reports
  self-made dialogs, tables, selects, tabs and the like (`use-kit-component`).
- **Login** is the kronos-ui `LoginPage` ([docs](../ui/components/LoginPage.md)); it reads `/api/v1/auth/config`, so the same page works
  for OIDC, forward auth, local accounts and dev.
- **State** uses Svelte 5 runes in `*.svelte.ts` classes; no legacy stores.
- **Styling** only through kronos-ui tokens/components; `npm run lint:kronos` must pass.
- **Types** mirror the API (camelCase). Keep them in `lib/types`, one file per resource.
- **Real-time**: SSE via `EventSource(api.url('/things/events'))`, WebSockets via `api.url(...)`
  with `ws(s)://`.

## kronos-ui dependency

- Local multi-repo development: `npm run pack:local` in `KronosUI/packages/ui`, then
  `"@aelytud/kronos-ui": "file:../../KronosUI/packages/ui/.local-pkgs/aelytud-kronos-ui-0.16.0.tgz"`.
- CI / production: the tarball attached to the KronosUI GitHub release, `"@aelytud/kronos-ui": "https://github.com/Aelytud/KronosUI/releases/download/v0.16.0/aelytud-kronos-ui-0.16.0.tgz"` (public, no token).
