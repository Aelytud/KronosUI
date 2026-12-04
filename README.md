![Kronos](docs/images/cover.png)

# KronosUI

A universal Svelte 5 + TypeScript UI system (`@aelytud/kronos-ui`) for Aelytud infrastructure tools (`Keto-Workspace`, `Autoland`, `Halcyon-Panel`, `Homemanager`, and future apps). Warm dark/light themes, self-hosted IBM Plex typography, keyboard-first navigation (`⌘K`), a tmux-style status line, and a shared `<KronosShell>` across every application.

## Structure

| Path | Description |
| --- | --- |
| [`tokens/tokens.json`](tokens/tokens.json) | Single source of truth for all 6 themes (`graphite`, `ink`, `coal`, `paper`, `ash`, `frost`), spacing, radii, shadows, and typography |
| [`scripts/build-tokens.ts`](scripts/build-tokens.ts) | Generates `tokens.css`, Tailwind v4 `@theme` (`tailwind.css`), and self-hosted `@fontsource` `fonts.css` |
| [`src/lib/`](src/lib) | Packaged `@aelytud/kronos-ui` library (Svelte 5 components, `KronosShell`, theme sync, hotkey engine, toast store) |
| [`src/cli/kronos-lint.ts`](src/cli/kronos-lint.ts) | `kronos-lint` CLI enforcing `docs/guidelines.md` rules |
| [`src/routes/`](src/routes) | Live SvelteKit playground (`npm run dev`) |
| [`docs/`](docs) | Design guidelines (`docs/guidelines.md`) and component documentation |

## Development

```sh
npm install
npm run build
npm run check
npm run lint:kronos
npm run dev
```

## Using in Aelytud Apps

### 1. Local multi-repo development (works on exFAT, NTFS, Linux, macOS)

Build a local tarball in `KronosUI`:

```sh
npm run pack:local
```

Then install it in the target app (`web/package.json`):

```json
{
  "dependencies": {
    "@aelytud/kronos-ui": "file:../../KronosUI/.local-pkgs/aelytud-kronos-ui-0.1.0.tgz"
  }
}
```

*(Using a packed `.tgz` avoids filesystem symlinks completely, so local development works identically on exFAT external drives and inside Docker builds.)*

### 2. GitLab npm Package Registry (production / CI)

1. Tag a release in `KronosUI` (e.g. `v0.1.0`). `.gitlab-ci.yml` verifies and publishes `@aelytud/kronos-ui` to GitLab's npm Package Registry.
2. In each app, configure `.npmrc` (see `.npmrc.example`) with your GitLab group npm endpoint and depend on `"@aelytud/kronos-ui": "^0.1.0"`.

### App entry CSS (`src/app.css`)

```css
@import "@aelytud/kronos-ui/styles.css";
@import "tailwindcss";
@import "@aelytud/kronos-ui/tailwind.css";
```

## Linting & Themes

- Themes: `graphite` (default), `ink`, `coal`, `paper`, `ash`, `frost` set via `data-theme` on `<html>`.
- Run `npx kronos-lint src` in any app to enforce Kronos guidelines (no raw hex colors outside `tokens.json`, no `transition: all`, no `uppercase` / `tracking-`, no `outline: none`, max `z-index: 50`).
