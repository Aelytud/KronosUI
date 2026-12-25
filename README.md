![Kronos](docs/images/cover.png)

# KronosUI

The platform every Aelytud application (`Autoland`, `Halcyon-Panel`, `Homemanager`, `Keto-Workspace`, and future apps) is built from:

- **[Platform standards](docs/platform/README.md)**: stack, repository layout, configuration, authentication, API, observability, frontend and delivery conventions. Every app follows them; new apps start from [`template/`](template).
- **Rust crates** ([`crates/`](crates)): `kronos-telemetry`, `kronos-config`, `kronos-http`, `kronos-auth`, `kronos-db`. They provide logging/metrics, layered YAML+env config, the axum server with RFC 9457 errors and health checks, authentication (Authentik OIDC, Authentik forward auth, local accounts, API tokens) and PostgreSQL.
- **UI library** ([`packages/ui`](packages/ui), `@aelytud/kronos-ui`): Svelte 5 + TypeScript components, design tokens, `KronosShell`, the API client and session for the Rust backend, and the standard `LoginPage`. Cloudflare- and UniFi-derived dark/light themes, self-hosted Inter and IBM Plex Mono, keyboard-first navigation (`⌘K`), and a tmux-style status line.

## Repository layout

| Path | Description |
| --- | --- |
| [`docs/platform/`](docs/platform) | Platform standards (start here) |
| [`crates/`](crates) | Shared Rust crates (`cargo test --workspace`) |
| [`packages/ui/`](packages/ui) | `@aelytud/kronos-ui` npm package |
| [`template/`](template) | `cargo generate` template for new applications |
| [`docs/ui/`](docs/ui) | Design guidelines and component documentation |

## Rust crates

```toml
[workspace.dependencies]
kronos-telemetry = { git = "https://github.com/Aelytud/KronosUI", tag = "v0.11.1" }
kronos-config    = { git = "https://github.com/Aelytud/KronosUI", tag = "v0.11.1" }
kronos-http      = { git = "https://github.com/Aelytud/KronosUI", tag = "v0.11.1" }
kronos-auth      = { git = "https://github.com/Aelytud/KronosUI", tag = "v0.11.1" }
kronos-db        = { git = "https://github.com/Aelytud/KronosUI", tag = "v0.11.1" }
```

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets --all-features -- -D warnings
cargo test --workspace --all-features
```

## UI package structure (`packages/ui`)

| Path | Description |
| --- | --- |
| [`tokens/tokens.json`](packages/ui/tokens/tokens.json) | Single source of truth for all 3 themes (`true-dark`, `light`, `dark`), spacing, radii, shadows, and typography |
| [`scripts/build-tokens.ts`](packages/ui/scripts/build-tokens.ts) | Generates `tokens.css`, Tailwind v4 `@theme` (`tailwind.css`), and self-hosted `@fontsource` `fonts.css` |
| [`src/lib/`](packages/ui/src/lib) | Packaged `@aelytud/kronos-ui` library (Svelte 5 components, `KronosShell`, `LoginPage`, API client + session, theme sync, hotkey engine, toast store) |
| [`src/cli/kronos-lint.ts`](packages/ui/src/cli/kronos-lint.ts) | `kronos-lint` CLI enforcing [`docs/ui/guidelines.md`](docs/ui/guidelines.md) rules |
| [`src/routes/`](packages/ui/src/routes) | Example console built only from the kit (`npm run dev`): network, compute, edge and observability pages |
| [`src/demo/`](packages/ui/src/demo) | Client side of the example: typed API calls, a reactive cache fed by server-sent events, formatting |
| [`mock/`](packages/ui/mock) | Mock backend served by Vite under `/api` (REST + `/api/stream` SSE): two sites, devices, clients, hosts, DNS, analytics and alert rules, ticking every 2 s |

## UI development

```sh
cd packages/ui
npm install
npm run build
npm run check
npm run lint:kronos
npm run dev
```

## Using in Aelytud Apps

### 1. Local multi-repo development (works on exFAT, NTFS, Linux, macOS)

Build a local tarball in `KronosUI/packages/ui`:

```sh
npm run pack:local
```

Then install it in the target app (`web/package.json`):

```json
{
  "dependencies": {
    "@aelytud/kronos-ui": "file:../../KronosUI/packages/ui/.local-pkgs/aelytud-kronos-ui-0.11.1.tgz"
  }
}
```

*(Using a packed `.tgz` avoids filesystem symlinks completely, so local development works identically on exFAT external drives and inside Docker builds.)*

### 2. GitHub release tarball (production / CI)

Tagging `KronosUI` (`vX.Y.Z`) runs `.github/workflows/release.yml`, which attaches the packed package to the GitHub release. Apps depend on it by URL, without a registry or token:

```json
"@aelytud/kronos-ui": "https://github.com/Aelytud/KronosUI/releases/download/v0.11.1/aelytud-kronos-ui-0.11.1.tgz"
```

The release steps are in [`docs/platform/delivery.md`](docs/platform/delivery.md#releasing-kronosui).

### App entry CSS (`src/app.css`)

```css
@import "@aelytud/kronos-ui/styles.css";
@import "tailwindcss";
@import "@aelytud/kronos-ui/tailwind.css";
```

## Linting & Themes

- Themes: `true-dark` (default), `light`, `dark` set via `data-theme` on `<html>`.
- Run `npx kronos-lint src` in any app to enforce Kronos guidelines (no raw hex colors outside `tokens.json`, no `transition: all`, no `uppercase` / `tracking-`, no `outline: none`, max `z-index: 50`, no menus placed by hand).

## License

[PolyForm Noncommercial 1.0.0](LICENSE): free to use, not for commercial purposes
