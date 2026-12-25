# Kronos design guidelines

**Kronos** is the single UI base for all Aelytud consoles, dashboards, and launchers (Halcyon, Keto Workspace, Homemanager, Autoland). Every app built with `@aelytud/kronos-ui` must look, structure navigation, edit data, and save settings identically.

## 1. Principles

1. **Structure is felt, not seen.** Surfaces are separated by a tone step (`bg-000` window → `bg-100` pane → `bg-200` inner) *or* by a hairline, never both.
2. **The data is the layout.** Lists of records use `Table` + right-hand `Inspector` (wrapped in `PageLayout`). Never build hand-rolled `<table>` grids or card grids for structured records.
3. **Text over decoration.** State is a `Status` glyph plus a word. Counts are numbers. Shortcuts are mono text shown in tooltips (`Button shortcut`, `NavItem shortcut`).
4. **One primary button.** At most one `variant="primary"` (`inverse`) button per view, placed last.
5. **The accent marks what is live or current.** Focus, active rail marker, active capacity bar segment, primary chart series. Never a button fill.
6. **Keyboard first.** `mod+k` command menu, `/` filter, `g` + letter navigate, `mod+s` save, `Esc` close.

## 2. Banned patterns (and what to use instead)

| Never | Instead |
| --- | --- |
| `KpiStrip` / `.u-kpis` 4-column stat bars (e.g. "Online / Offline / Weak / Low battery" header strips) | `ResourceOverview` (Donuts), `MetricList` in a `Panel`, `CapacityBar`, or compact inline `PageHeader meta` |
| Uppercase, letter-spaced micro labels (`uppercase`, `tracking-*`) | Sentence case `.u-type-label` (`13px 500 ink-muted`) |
| A field in a form that appears or changes with a bare `{#if}` | `Reveal` (comes and goes) or `Swap` (one of several) |
| Raw `<table>` or `<details>` in app Svelte files | `Table` / `KeyValue` and `SectionDisclosure` / `Accordion` |
| Inline `style="display: flex; gap: 20px..."` or raw `px` layout spacing | `PageLayout` + `--space-*` tokens (`--space-1`..`--space-12`) |
| Separate "Create X" item in the sidebar | Primary `Button` in `PageHeader` (`actions` snippet) |
| Duplicate navigation links in `brandLinks` | Only app switchers or genuine alternate display modes (e.g. `Wall display`) |
| Destructive delete/remove/revoke without confirmation | Mandatory `ConfirmDialog` with `tone="danger"` |
| Mixed immediate auto-save and per-card Save buttons in one settings section | `SettingRow` + `Switch` (immediate) OR `StickySaveBar` (explicit save) |

## 3. Themes, tokens, spacing, and typography

### Themes
Three themes set via `data-theme` on `<html>`:
- `true-dark` (default): near-black canvas `#030303`, ringed cards, orange accent.
- `dark`: UniFi blue-grey slate `#131416`.
- `light`: light grey canvas `#eef0f3`, white panes.

### Spacing & sizes (from `tokens.json`)
- Spacing scale: `--space-1` (`4px`), `--space-2` (`8px`), `--space-3` (`12px`), `--space-4` (`16px`), `--space-5` (`20px`), `--space-6` (`24px`), `--space-8` (`32px`), `--space-12` (`48px`).
- Radii: `--radius-sm` (`4px`), `--radius-md` (`8px`), `--radius-lg` (`12px`).
- Shell sizes: `--rail-width` (`56px`), `--sidebar-width` (`260px`), `--inspector-width` (`360px`), `--control-sm` (`28px`), `--control-md` (`32px`), `--row` (`44px`), `--statusline` (`24px`).
- Drawer sizes: `--drawer-sm` (`420px`), `--drawer-md` (`520px`), `--drawer-lg` (`720px`), `--drawer-xl` (`900px`).

### Typography
Fonts: `IBM Plex Sans` (`--font-sans`), `IBM Plex Mono` (`--font-mono`), `IBM Plex Sans Condensed` (`--font-figure`).
Generated `.u-type-*` classes from `tokens.json`:
- `.u-type-display` (`32/38 600`), `.u-type-title` (`20/28 600`)
- `.u-type-heading` (`14/20 600`), `.u-type-body` (`14/20 400`), `.u-type-body-strong` (`14/20 500`)
- `.u-type-small` (`13/18 400`), `.u-type-label` (`13/18 500`)
- `.u-type-code` (`13/20 mono`), `.u-type-mono-sm` (`12/16 mono`)
- `.u-type-figure-lg` (`44/48 500`), `.u-type-figure` (`28/32 500`), `.u-type-figure-sm` (`18/24 500`)

Sentence case everywhere. No letter-spacing below 20px. Numbers use `tabular-nums`.

## 4. App Shell & Sidebar Information Architecture (IA)

All console apps use `KronosShell` (`showRail={false}`, `showTopbar={false}`, `showStatusLine={false}` by default, `accessHref="/access"`, `settingsHref="/settings"`) and `PageLayout` inside routes.

Every console sidebar follows a strict **3-zone hierarchy** (at most 3 named `NavGroup`s):
1. **Zone 1 — Domain / Primary**: core user objects and overviews (e.g. `Servers`, `Home`, `Solar & Energy`, `Launcher`, `My sessions`, `Live sessions`).
2. **Zone 2 — Infrastructure / Operations**: cluster, topology, and templates (e.g. `Nodes`, `Templates`, `Devices`, `Automations`, `Topology`).
3. **Zone 3 — System**: identical across all console apps:
   - `Event logs` (`/logs`, when present)
   - `Access & Groups` (`/access`, gated by `rbac.read | rbac.manage`)
   - `API tokens` (`/tokens`, gated by `tokens.manage`)
   - `Settings` (`/settings`)

Rules:
- **No Create links in the sidebar.** Create actions belong in `PageHeader` (`actions` snippet).
- **`brandLinks` (brand dropdown)** contains ONLY app-switching (`apps`) and genuine alternate display modes (e.g. Homemanager `Wall display` → `/display`). Never duplicate sidebar routes or create links.
- **Standalone exceptions**: Start pages (Autoland `/`) and full-screen launchers/viewports (Keto `/`, `/workspace/[id]`, Homemanager `/display`) may omit `KronosShell` sidebar chrome, while their management/admin routes (`/access`, `/tokens`, `/settings`, `/nodes`, `/templates`, `/workspaces`) use the standard 3-zone shell.

### Page backgrounds

Start pages, the page of one thing, and everything that creates or adds something have a quiet ASCII background (`PageGround`, or the `ground` of `LauncherFrame`). Creating and adding always uses `contours`. Lists, settings, access, tokens, nodes and logs have none. See [PageGround](components/PageGround.md).

## 5. Permissions & RBAC UI

- **Global RBAC (`/access`)**: Every app exposes `/access` using `PageLayout` + `PageHeader` + `AccessManager`. When an app also manages a second global access scope (e.g. Keto template ACLs), `/access` uses `Tabs`: Tab 1 = `Access groups` (`AccessManager`), Tab 2 = app scope (`ResourceAccess`).
- **Per-resource ACLs (`ResourceAccess`)**: Per-server permissions, load balancer/domain ACLs, and template access lists all use Kronos `ResourceAccess` (`Table` of grants + `Drawer size="md"` with `Role` presets / `PermissionMatrix` or target checkboxes + `ConfirmDialog` on remove).
- **Ephemeral sharing**: Temporary invite links (e.g. Keto session shares) use a lightweight `Dialog` with `ConfirmDialog` on revoke.

## 6. Node & Cluster Overviews

All node/cluster views use `ClusterNodes`:
- Top `ResourceOverview` donuts (aggregate CPU, Memory, optional Pods/GPU).
- Optional `ChartPanel` + `BarGauge` for GPU pools.
- Unified `Table` with `Status` + `CapacityBar` (workload split + live usage marker when available).
- Right-hand `Inspector` with Capacity & Room `KeyValue`, Health conditions, Workloads on node, System info, Taints, and Labels (`SectionDisclosure`).

## 7. CRUD Workflows (3-Tier Rule)

1. **Tier 1 — Complex multi-step primary creation** (`/machines/new`, `/servers/new`): dedicated route using `.u-flow` + `Steps` + `ChoiceGrid` + `SectionDisclosure` + `FileDrop`.
2. **Tier 2 — Standard create & edit forms** (CRDs, quotas, bridges, automations, scenes, rooms, ports, schedules, LBs, domains, resource grants, guides): slide-over `Drawer` (`size="sm" | "md" | "lg" | "xl"`).
3. **Tier 3 — Short focused actions** (rename, icon picker, share link, new group name, destructive confirmations): `Dialog` or `ConfirmDialog`.
4. **Mandatory confirmation**: Every destructive delete, remove, force-stop, or revoke action MUST open `<ConfirmDialog tone="danger">`.

## 8. Settings & Save Semantics

- Console apps expose a dedicated `/settings` route wrapped in `<PageLayout variant="settings">`, organized with `Tabs`, `Section`, `SettingRow`, and `Card`.
- **Two strict save modes (never mix in the same section)**:
  1. **Immediate apply**: ONLY for simple `Switch` controls inside `SettingRow` or browser-local preferences (e.g. Autoland Customize drawer), always showing toast feedback.
  2. **Explicit save**: All form settings use `<StickySaveBar>` (`dirty`, `saving`, `onsave`, `ondiscard`, `mod+s`). Never scatter per-card Save buttons across a page.

## 9. Enforcement (`kronos-lint`)

Every app runs `kronos-lint src` before build/merge. It fails on:
- `no-banned-kpi-strip` (`KpiStrip`, `KpiItem`, `.u-kpis`, `.u-kpi`)
- `no-inline-layout-style` (inline `style="...gap/padding/margin/display:flex|grid/font-size..."`)
- `no-raw-spacing-px` (hardcoded `>= 3px` values on `gap`/`padding*`/`margin*`)
- `no-native-details` (raw `<details>` — use `SectionDisclosure` or `Accordion`)
- `no-raw-table-tag` (raw `<table>` — use `Table` or `KeyValue`)
- `no-hand-made-popup` (a menu or panel placed with `position: absolute`; take `Dropdown`, `Popover` or the [`anchored`](components/Popover.md) action, which no card can cut off)
- `use-kit-component` (own dialogs, menus, tabs, selects and the like)
- `no-transition-all`, `no-uppercase-or-tracking`, `no-outline-none`, `max-z-index-50`, `no-raw-hex`

### Gallery and `check-ui`

`/kit/components` in the playground shows every component in every variant and state. A new component or variant goes in there. `packages/ui/scripts/check-ui.mjs` drives the gallery in a real browser at 1920, 1440, 1024 and 390 px and reports components that are missing, text that is cut off, parts that run over their edge, and popups that are cut off, covered, or do not close and give the focus back properly. Run it by hand before a release; it needs a Playwright from elsewhere (see the head of the file).

```bash
npm run dev
PLAYWRIGHT=/path/to/playwright-core CHROMIUM=/usr/bin/chromium node scripts/check-ui.mjs --base http://localhost:5173
```

Times relative to now ("3 days ago") come from `relativeTime`, always in English like the rest of the text.
