# Kronos design guidelines

**Kronos** is a universal UI base for infrastructure tools: consoles, dashboards, docs and logins. It is named after the Titan who ruled the golden age, long merged in tradition with Chronos, time itself — and time is what these tools show: uptime, logs, timelines, what changed and when. The examples show it at work in one homelab (unyct.com), but nothing in it is tied to that lab. It should feel like a well-kept terminal, not a SaaS template: warm dark greys, text instead of decoration, tables instead of card grids, and one signature, the tmux-style status line at the bottom of every app.

It comes in six themes and has its own data-viz layer for dashboards. Start with the examples (`examples/index.html`): ExampleHosts is the reference screen, ExampleMonitoring the reference dashboard. Every new screen should be recognisably the same app in every theme.

## Principles

1. **Structure is felt, not seen.** Surfaces are separated by a tone step (`bg-000` window → `bg-100` pane → `bg-200` inner) *or* by a hairline, never both. Most things have neither and are grouped by spacing.
2. **The data is the layout.** A list of hosts is a Table, a disk is a Progress bar with real GB, a log is mono text. Each page has one dominant element; details go into the Inspector on the right.
3. **Text over decoration.** State is a line glyph plus a word. Counts are numbers. Shortcuts are mono text. Icons name actions (Shell, Refresh) and apps in the IconRail; never on sidebar items, cards or empty states.
4. **Chrome recedes.** Labels, column headers and axes use `ink-muted` and regular weight. Names, values and body text use `ink`; names and values in 500. Only titles are 600.
5. **One white button.** The primary action is `inverse` with its shortcut, at most one per view, placed last.
6. **The accent marks what is live or current.** Focus, the active app in the rail, the status-line session, the current TOC entry and the main data series. It is never a button fill, never decoration.
7. **Keyboard first.** ⌘ K command menu, `/` to filter, `G` + letter to navigate, `C` to create, `J`/`K` through rows. Shortcuts are shown next to the things they trigger.
8. **Real values.** Examples and empty states use real hosts, IPs and sizes from the lab, never placeholders.

## Never, and what to do instead

| Never | Instead |
| --- | --- |
| Uppercase, letter-spaced micro labels (eyebrows, section labels) | Sentence case `label` style (13px 500 `ink-muted`), or no label and more space |
| Small label above a title (“WORKLOAD / gitlab”) | A specific title: “gitlab” with a mono fact line |
| Icon + title + description cards in lists of records | Table rows. Exception: tiles on a dashboard or launcher (see *Dashboards and launchers*) |
| Stat cards with big numbers on list and detail pages | The PageHeader `meta` strip: `14 guests · 2 unhealthy · 48 / 62 GB memory`. On user-built dashboards, tiles may lead with their value |
| A border around a surface that already differs in tone | Tone step only; hairlines only for row dividers, inputs, the inspector edge |
| Boxed tables | Unboxed table on the pane, dividers drawn once |
| Status dots, pills, tinted badges, key-cap boxes | `Status` glyph + word, `Count`, `Kbd` as text |
| Callout with icon and coloured border or background | One `bg-200` row: tone word + sentence |
| Centered empty state with illustration | One left-aligned sentence + the action and its shortcut |
| Toggle switches in forms saved with a button, tag chips in fields | Checkbox (a Switch only for settings that apply at once); MultiSelect shows names and `+n` |
| Spinners | Skeletons on the first load, a LoadingBar while refreshing, the button says “Deploying…”; tables keep old rows and show “Updated 12 s ago” |
| Hover effects on things you cannot click | Hover only on buttons, links, rows and clickable cards |
| Gradients and glows as decoration, grid or dot backgrounds, emoji | Flat tone steps; a glow only on the current step, the live data point and the rail marker; an AsciiField as the only background texture |
| Card grids of stats | A MetricList in a Panel next to the main chart, on a ruled board of Panels |
| A grey, smaller word hanging off the right of a title, tab, value or field (actor, count, unit, weekday, “today”) | One run in one style, or its own support line, or nothing |
| Boxes, rings or tiles around status icons | The bare glyph |

## Dashboards and launchers

Lists of records stay tables. Two kinds of screen are different, because the user arranges them and reads them at a glance:

- **Dashboards** (Homemanager home, a server's overview) are a `DashboardGrid` of tiles the user can move, resize, add and remove. A tile is a Panel or an EntityTile; it may lead with its state or value (“21.5 °C”, “On · 80 %”) and an icon that names the device. Edit mode is explicit (an *Edit dashboard* button), and the layout is saved per user.
- **Launchers** (Autoland) are a grid of app tiles: icon, name, one line of status. Favourites and recently opened apps come first; typing filters at once; `Enter` opens the first match.

Domain-specific widgets (energy flow, server cards, workspace tiles) live in the app that owns them, built from kit primitives. The kit only holds what at least two apps use.

## Themes

Three themes, taken from the Cloudflare and UniFi consoles. Set `data-theme` on `<html>`; the user's choice is stored in authentik so every app follows it (ThemePicker, ExampleAppearance).

| Theme | Mode | Character | Primary action |
| --- | --- | --- | --- |
| `true-dark` (default) | dark | Cloudflare: near-black canvas, ringed cards a step lighter, orange mark | Cloudflare blue |
| `light` | light | Cloudflare: white cards on a faint grey canvas | Cloudflare blue |
| `dark` | dark | UniFi: blue-grey slate | UniFi blue |

- Every text token passes 4.5:1 on `bg-000`…`bg-200`, controls 3:1, in every theme.
- “Follow system” pairs `true-dark` with `light`. Build and check every screen in at least one dark and one light theme.
- Never hard-code a theme's colours in an app: everything comes from tokens, so another theme is only a tokens change.

## Layout (Cloudflare)

- **Shell:** one full-height sidebar (260px) on the canvas, separated by a hairline. On top: brand + site switcher (58px, aligned with the top bar), then “Quick search… ⌘K” (opens the command menu), then the navigation: ungrouped items first, then one labelled group per area. Items are 34px, 13px/500, radius 8; the current one sits on `bg-200`. `badge` adds a dashed pill (“New”, “Beta”).
- **Top bar:** 58px with breadcrumbs (`crumbs` on KronosShell; a crumb with `switcher` gets ⇕ and opens a picker) and the `topbar` snippet on the right for live state, alerts and the account. The tmux status line is off in this layout (`showStatusLine={false}`).
- **Cards:** Panels and tables are ringed cards (`bg-100`, 1px `line-strong` ring, radius 8). The card head is a shade darker than the body, 52px, title 14px/500 in `ink-muted`. A table inside a Panel spans the full card width.
- **Boards:** `.u-board` stacks cards with 16px gaps; `.u-board-row` puts a main card (2fr) beside a side card (1fr), one column below 1100px.
- **Controls:** 32px, radius 8. Secondary buttons are a ring, not a border; the primary button is `inverse` (blue). Segmented controls are the Cloudflare tab bar: a recessed track and a raised current tab.
- **Status:** a coloured dot and a word (“● Running”); busy states spin, live ones ping.
- **Settings:** a Section's rows form one card, split by hairlines.

## Data visualisation

Charts (`AreaChart` and `BarChart`) run on **uPlot** (high-DPI Canvas2D) with Grafana's TimeSeries/BarChart interaction model and UniFi's bi-directional traffic layout:

- **Series palettes (`classic`, `cool`, `warm`).** Multi-series charts use Grafana's Classic Palette (`series-1` … `series-5`: green `#73bf69`, blue `#5794f2`, yellow `#fade2a`, purple `#b877d9`, orange `#ff9830` on dark themes; darkened accessible variants on `light`) by default, with `palette="cool"` (cyan/indigo/violet/teal/rose) and `palette="warm"` (amber/coral/gold/magenta/emerald) presets available on `AreaChart` and `BarChart`. Comparison series (yesterday, last week) are `data-muted`, dashed. A series keeps its colour when others are hidden.
- **Status colours are never series.** `warning` and `danger` only appear as thresholds, threshold bands, bars that cross a threshold and failed buckets in a sparkline.
- **Single-value visuals** (sparklines, donuts, BarList, Progress, KPI) stay in the theme's `data-1` / `data-muted` — they are the brand, charts are the instrument.
- **TimeSeries (`AreaChart`):** rendered on Canvas2D via `uPlot` with high-density buckets (e.g. 5 min buckets for 24 h = 288 points), inline mode switcher (`Line`, `Smooth`, `Step`, `Bars`), drag-to-zoom brush selection (`Reset zoom` button + double-click reset), cross-panel synchronized crosshairs (`syncGroup`), and a floating Y-axis pointer value readout pill.
  - `mirrored` renders UniFi-style bi-directional traffic: Download (`↓`) above `0` and Upload (`↑`) below `0` with positive Y-axis labels and tooltip values.
  - `thresholds: [{ value, tone, label }]` draw a dashed line in the tone, pill label, and tint the band above it.
  - `annotations: [{ at, label }]` mark events (deploys, backups) with a dotted line, baseline marker, and label pill.
  - Legend table below: Name, Min, Mean, p95, Max, Last (all 5 stat columns sortable, dynamically scoped to the active zoom window). Hovering a row fades every other series to 16 %; clicking isolates that series (click again for all, Ctrl/⌘-click to toggle one).
  - Hover: dashed vertical crosshair, ringed dots per series, a `VizTooltip` showing timestamp, sorted values, crossed thresholds, and click-to-pin sticky mode (`Esc` to release).
- **BarChart:** `uPlot.paths.bars` with crisp 1 px edges, drag-to-zoom, cross-panel cursor sync, threshold-crossing bar coloring, Grafana `VizTooltip`, and `Min · Mean · p95 · Max · Last` legend.
- **Sparklines:** a smooth line with a soft gradient fill and an end dot in `data-1`; `kind: 'bars'` for counts per bucket (backups, uptime per day), with buckets below the target in `danger`.
- **Axes and grid** are hairlines in 8 % `ink` horizontal / 5.5 % vertical, labels 11.5px `ink-muted` with tabular numbers. No dual axes.
- **Figures** use IBM Plex Sans Condensed 500 with tabular numbers: `figure-lg` 44px for the one headline number, `figure` 28px in the KpiStrip.
- **Layout:** a `.u-board` of card Panels with one dominant chart and a MetricList (“Key metrics”) beside it: each metric with what it measures, its trend, value and delta against a named period. KpiStrip only for reporting views where three numbers are the whole story. A Panel's `menu` (View, Explore, Copy link, Download CSV) appears as `···` in its header on hover.
- **Labels:** say what and where — “WAN traffic”, unit on the axis. Deltas name their period (“vs yesterday”) and colour only their arrow by meaning (`goodWhen: 'down'` for power, errors, latency).

## Colour

Cloudflare greys are neutral (chroma 0), UniFi greys lean blue.

| Role | Tokens | Rule |
| --- | --- | --- |
| Grounds | `bg-000` window, sidebar, status line · `bg-100` pane, menus · `bg-200` inner surfaces, hover · `bg-300` selected | Step up into the content. Never nest the same tone. |
| Lines | `line` row dividers, inspector edge, tab rail · `line-strong` tree guides, connectors · `control-border` inputs, secondary buttons | Draw each line once. |
| Text | `ink` names, values, titles, body text, table cells · `ink-muted` labels, column headers, axes, support lines · `ink-subtle` placeholders, disabled items, future steps | All three pass 4.5:1 on `bg-000`…`bg-200` in every theme. |
| Accent | `accent` · `on-accent` | Focus ring, rail marker, status-line session, current TOC entry, the main data series. Never a button fill. |
| Status | `success` · `warning` · `danger` · `info` | Status glyphs, HTTP codes, deltas and uptime ticks; always with a word. `DELETE` and destructive labels use `danger`. |
| Data | `data-1` · `data-muted` · `data-track` · `glow` | Chart marks only, never text. |
| Depth | `highlight` · `shadow-pop` | 1px inset top edge on the pane, menus, the selected segment; shadow only for floating layers. |
| Inverse | `inverse` · `on-inverse` | Primary button, checked checkbox. |

## Typography

Inter (variable, self-hosted through `@fontsource-variable/inter`) for UI, as in the Cloudflare dashboard, with a slight negative tracking; IBM Plex Mono for machine values.

| Style | Size | Use |
| --- | --- | --- |
| `figure-lg` · `figure` · `figure-sm` | 44 · 28 · 18, Plex Sans Condensed 500 | Dashboard numbers only |
| `display` | 32/38 600, −0.02em | Login and docs titles only |
| `title` | 20/28 600, −0.01em | Page title = the object's name |
| `heading` | 14/20 600 | Sections, dialog titles |
| `body` / `body-strong` | 14/20 400 / 500 | Default / names, buttons, active nav |
| `small` | 13/18 | Table cells, descriptions, callouts, meta strip |
| `label` | 13/18 500 | Column headers, group titles, field labels in dense views |
| `code` / `mono-sm` | 13/20 · 12/16 mono | Hostnames, IPs, commands / status line, methods, shortcuts |

Sentence case everywhere. No letter-spacing below 20px. Every number is tabular; units follow a non-breaking space in the value's own style (`612 GB`, `41 d`). Numeric columns are right-aligned. Times are relative (“12 s ago”) with the absolute time where it matters.

## Space, radius, size

Spacing 4 · 8 · 12 · 16 · 24 · 32 · 48 (`space-1`…`space-12`): tight inside a group, 24 between groups, 32+ between sections. Nothing else.

Three radii, no exceptions: `radius-md` 6 for every control and floating layer (buttons, inputs, selects with their attached list, menus, toasts, tooltips, rows, inner surfaces); `radius-sm` 4 for parts inside a control (menu items, segments, checkboxes, inline code); `radius-lg` 10 only for the three large surfaces (content pane, dialog, command menu). A dropdown that opens from a field squares the touching corners instead of adding a new shape.

Sizes: `rail-width` 56 · `sidebar-width` 232 · `inspector-width` 320 · `control-md` 32 · `control-sm` 28 · `row` 36 · `statusline` 24.

## Restraint inside a component

- **Two text styles per component, at most.** A name (14px, 500, `ink`) and one supporting style (13px, 400, `ink-muted`). No third size, no mono-plus-sans-plus-caps mixes inside one card or row.
- **Icons sit bare.** A status glyph in a timeline, list or row has no box, ring or tile around it; the colour of the stroke is enough.
- **One coloured element per component**, and only when it means state (the Status glyph). Numbers, units and kinds stay in the text colours.
- **No text below 13px** in content — meta, hints, units, counts, timestamps, column headers. Only the status line and chart axis ticks use 12px. Reading text (accordion, callout, dialog, descriptions, page meta) is 14px.
- **Content is `ink`.** Table cells, body text, tree items, chart legends and values are read, so they are full `ink`. `ink-muted` is for labels next to values, column headers, axes and support lines. `ink-subtle` is never used for text that carries information; only for placeholders, disabled items, future steps and icon chrome.
- **No muted add-ons.** Nothing is attached to the right of a text in a smaller or lighter style: no grey actor after a title, no grey count after a tab, no weekday or zone after a value, no grey unit, no aside next to a section title. What belongs together is one run in one style (`Guests 14`, `03:15 CET`, `4 cores`, `14 guests`); what doesn't belong goes onto its own support line or is left out.
- Units, counts and shortcuts sit at the same size and font as the value they belong to, never shrunk (`128 GB` is one mono run).
- A shortcut inside a button takes the button's own text colour, so it has the same contrast as the label.

## Keyboard

Every shortcut that is shown works, and every shortcut that works can be found in a tooltip.

- Shortcuts are written once as combos (`mod+k`, `/`, `c`, `g h`, `mod+enter`) and passed to the component that owns the action: `Button shortcut`, `NavItem shortcut`, `Input hotkey`, Menu and CommandMenu items. The component registers the key. Apps use `Kronos.useHotkey(combo, fn)` for anything else.
- **Keys are shown in the tooltip, not inline.** Hovering (or tabbing to) a button, nav item, rail item or menu item shows `label  key`. Input fields get no tooltip; their key (`/`, `mod+k`) is listed in the command menu. Only the command menu and picker footers list keys in the open, as instructions.
- `mod` is ⌘ on macOS and `Ctrl` on Linux and Windows. Single-letter shortcuts are ignored while typing in a field; `mod+…` and `Esc` always work. `g h` is a sequence (press g, then h within 0.9 s).
- Key glyphs (⌘ ⇧ ⌥ ↵ ⌫ arrows) are drawn as inline SVG by `Kbd`, never taken from a font, so they look the same on every OS and font. The same goes for every arrow in the UI (deltas, ranges): they are `Icon`s, not characters.
- Standard keys everywhere: `mod+k` command menu, `/` focus the page filter, `c` create, `g` + letter navigate, `mod+s` save, `mod+enter` confirm, `Esc` close. Lists: `↑ ↓` or `j k` move, `Enter` opens, `x` selects. Calendars: arrows by day/week, `PgUp/PgDn` by month, `Home/End` week, `Enter` picks. Tabs and Segmented: `← →`.
- A shortcut press gives the same visible feedback as a click (the button dips for 140 ms).

## Loading, errors and empty

Every view has four states, and each looks like the system:

| State | What it shows |
| --- | --- |
| First load | Skeletons in the shape of the content (`loading` on Table, Kpi, KeyValue, charts). Nothing for 250 ms, then a calm fade-in with a slow highlight. Known labels stay real text. |
| Refresh | The old data stays, a 2px indeterminate LoadingBar runs along the top of the Panel or pane. |
| Long job | A determinate LoadingBar with step and percentage; buttons say “Deploying…”. Never a spinner. |
| Failed | ErrorState in place of the part that failed: danger Status, cause, the failing request, Try again, Details. |
| Empty | EmptyState: one sentence and the action that fills it. |

## ASCII art

ASCII is texture, never a font or an icon. `AsciiField` draws a generative field in Plex Mono behind calm surfaces, each pattern with a job:

| Pattern | Looks like | Where |
| --- | --- | --- |
| `contours` | topographic lines; `- / \ |` follow the slope of a noise field | login, covers, empty states |
| `dither` | a tone that rises towards one side, ordered-dithered with ` .:-=+*#` | covers, 404, hero areas |
| `flow` | short strokes along a slowly turning vector field | maintenance, long-running jobs |
| `waves` | stacked swells that drift sideways | quiet screens, “offline for now” |
| `grain` | sparse `. : +` specks | errors, charts without data |

- **Lens:** with `lens`, a soft circle around the pointer shows a denser version of the same field — the terrain comes forward where you look. Mouse only; nothing on touch screens.
- **Motion:** `animate` drifts the field one frame every 120 ms; stopped with reduced motion and in background tabs.
- 8–12 % of `ink` (×3 inside the lens), always masked away from the text. `aria-hidden`, not selectable, no pointer events of its own.
- Never inside tables, forms, toolbars, charts with data, cards or anywhere the user works, and never as a logo, icon or heading.

## Hover

One hover language for everything, so the pointer always gets the same answer:

| Element | Hover |
| --- | --- |
| Rows and items (menu, nav, tree, table, calendar, pager, ghost buttons, accordion header) | `--hover` overlay: `ink` at 7 % over whatever surface it sits on, so it is visible on `bg-100` and `bg-200` alike. Pressed or current-in-list: `--press` (11 %). |
| Bordered controls (input, select, secondary button) | Border one step brighter (`control-border-hover`); buttons also take the 7 % fill. Fields never change their fill. |
| Primary button | Fill blends 14 % towards the ground. No opacity fade. |
| Danger button | Red border and a 10 % red wash. |
| Text-only controls (tabs, crumbs, table of contents, segments, sortable headers) | `ink-muted` → `ink`. No underline, no background. |
| Placed objects (topology node, card) | One surface step up (`bg-300`). |

All of them fade in 80 ms. Selected states are never the same as hover: a current page or day is an `inverse` square, a selected row `bg-300`.

## Motion

Nothing snaps. Every change of state moves, briefly, and the duration follows the size of the change.

| Token | Duration | Used for |
| --- | --- | --- |
| `--dur-1` | 80 ms | Hover, press, focus, row highlight, tab underline and segmented thumb sliding |
| `--dur-2` | 120 ms | Menus, selects, pickers, popovers, tooltips, command menu, chevrons |
| `--dur-3` | 180 ms | Accordion height, dialogs, toasts, theme cross-fade |
| `--dur-4` | 280 ms | Data changes in charts, progress and meters |

- Entries and exits both use `--ease-out` (fast start, soft landing): a closing list starts collapsing on the first frame instead of hesitating and then snapping shut. Things that move between two places use `--ease-in-out`.
- Closing an attached list: the list rolls back up into its field, the field keeps its open shape until the list is gone, then its corners round off in 80 ms.
- A changing value fades in place (`Ticker`, 120 ms), as on the Slider value. A live reading that is watched (WAN rate, CPU in a MetricList) counts to its new number over 420 ms (`Num animate`); counts and table cells never count.
- A table cell whose state changes while the page is open washes once (`live` column, 1.2 s) so the change is seen without being read. Only columns that change rarely (state, status) are `live`; a column that changes every tick would shimmer.
- Live tables do not re-sort under the pointer: while it rests on the table (or focus is inside), the order holds; it catches up when the pointer leaves. Rows slide to their new place (`animate:flip`, 220 ms).
- Lists unroll out of their field, popovers rise 4px and fade, dialogs scale from 98.5 %, toasts rise 8px, accordions open by height, check marks draw their stroke, the tab underline and the segmented thumb slide to the new item.
- Tooltips wait 400 ms before they appear, so passing the pointer over a toolbar does not flash them. Once one is open, the next opens at once while the pointer scans along.
- Three curves beyond the defaults: `--ease-spring` (3 % overshoot) only for small things a finger moves (switch thumb, radio dot, button release); `--ease-drawer` for surfaces that slide in (Inspector, 260 ms) and the active marker in rail and sidebar, which slides to the new page (`onNavigate(pageTransition)`).
- Transitional states (Booting, Stopping, Updating) use `Status busy` — the glyph spins. `Status pulse` rings out of the glyph for what needs eyes now (firing alerts); never on healthy states. The status line's `live` dot breathes.
- Reversible actions happen at once and offer Undo in the toast (`pushUndo`, 6 s, the countdown shows as a hairline and pauses under the pointer). Confirm dialogs are for what cannot be taken back.
- Charts draw at their real size on the first frame; data transitions only start once the chart is on screen, so nothing morphs while a page loads.
- Only `transform`, `opacity`, colours and `grid-template-rows` are animated; properties are always listed (no `transition: all`). `prefers-reduced-motion` reduces every duration to 1 ms and stops the topology flow and spinners.

Why these numbers: 100 ms is the limit for a response to feel instantaneous (Card, Robertson & Mackinlay 1991; Nielsen 1993). The Nielsen Norman Group recommends 100–500 ms for most UI animation, about 100 ms for simple feedback like checkboxes, and the shortest duration that is not jarring. Heer & Robertson (InfoVis 2007) showed in two controlled experiments that animated transitions between chart states significantly improve graphical perception, which is why data changes get the longest duration.

## Layout

- **App** (`.u-app`): IconRail | Sidebar | pane, with the StatusLine across the bottom. Single-view apps drop the sidebar (`.u-app.no-sidebar`). Pane `.u-main`: `bg-100`, `radius-lg`, 8px from the window edges, no border. Inside: PageHeader → toolbar → Table, and the Inspector on the right for the selection.
- **Settings**: 240px heading column, fields max 440px, groups separated by 40px of space; Save with ⌘ S at the bottom.
- **Docs**: wordmark bar with ⌘ K, text Tree on the window ground, article max 640px in the pane, “On this page” with the current entry in `accent`.
- **Canvas** (ExampleTopology): Topology plate on `bg-000` with Nodes (kind, port LEDs, facts, mini meters), right-angle links with labels and a live flow, zoom/fit and legend, Inspector with Activity Timeline on the right.
- **Login**: wordmark, “Sign in” in `display`, two labelled fields, primary + passkey; right panel lists the real services and their state. This is the authentik target.

## Forms, dates and times

- **Choose the control by the question.** Yes/no → Checkbox. 2–5 short options → Segmented; with descriptions → RadioGroup. 3–15 options → Select; several → MultiSelect. A number on a scale → Slider (+ NumberInput when exact). Free text → Input / Textarea. Files → FileDrop.
- **Dates** are ISO (`2026-12-12`) in mono in fields and tables, short and human in prose and buttons (`25 Nov – 2 Dec`). Weeks start on Monday. Relative times (`2 h ago`) in lists, absolute on hover.
- **Times** are 24 h with the zone where schedules are involved (`03:15 CET`).
- **Ranges** for dashboards and logs use DateRangePicker with presets and an explicit Apply.
- **One frame for every field:** label above, `control-border` (hover `control-border-hover`, focused or open `control-border-active`), `radius-md`, 32px. Keyboard focus adds the 2px `focus` ring. Lists and calendars either extend out of the field (Select, MultiSelect, TimePicker) or float 4px below as a popover (DatePicker, DateRangePicker) with the same radius and `shadow-pop`.
- **Plain HTML** gets the system too: `.u-prose` styles headings, lists, blockquote, table, dl, hr, mark, kbd, abbr and small; `src/kronos.css` styles native `progress` and the scrollbars.

## The status line

The signature of every Kronos app, 24px, mono 12px on `bg-000`: `unyct | 1:hosts | 2:workloads … mgmt-02 degraded | pve-02 up 41d load 0.42 | 22:14`.

- Left: the session segment (app name) in `accent`, then the app's views numbered like tmux windows.
- Right: what needs attention now, in its tone; the host and its vitals; the time.
- It is the only accent fill in the system. Persistent problems live here, not in toasts or banners.

## Copy

English, short, literal.

- Buttons: verb + object — “Deploy gitlab”, “Restart”, “New VM”, “Save changes”.
- Titles: the object's name. Meta: numbers with nouns.
- Status: Running, Degraded, Failed, Syncing, Stopped.
- Errors: what happened + what to do. “Wrong password. Try again or reset it.” “host 10.10.12.30 unreachable at 03:12.”
- Empty: what is missing + what will appear. “No workloads on k8s-svc yet. Services appear here once Argo CD has synced them.”
- No exclamation marks, emoji, “Oops”, “please”, “seamless”, “powerful”.

## Brand

The system's own wordmark is “Kronos” in IBM Plex Sans 600, `ink`, −0.035em, used on covers and docs. Apps built with it carry **their own** name: the rail mark, the switcher and the status-line session show the app or lab (“unyct” in the examples), never “Kronos”. The status-line session and the rail marker are the branded colour moments.

## Integration

- **Other stacks (Nuxt, Go templates, HTML):** use the `tokens/tokens.css` variables and the `u-*` classes from `src/kronos.css`; the markup of the examples is the reference. Layout helpers: `u-app`, `u-board`, `u-main`, `u-main-col`, `u-main-body`, `u-toolbar`, `u-spacer`, `u-prose`, `u-toc`, `u-name`, `u-num`, `u-unit`.
- **Tailwind:** map the variables in `theme.extend`, reset the default palette (`--color-*: initial`) and set `borderRadius.full` to `var(--radius-md)`.
- **Lint:** fail CI on `uppercase`, `tracking-`, `letter-spacing` below 20px, `transition: all`, raw hex outside `tokens/tokens.css`, `outline: none` and `z-index` above 50.
- **Themes:** `data-theme="true-dark|light|dark"` on `<html>`; `src/kronos.css` sets `color-scheme` for the light one.
- **Third-party apps** (authentik, Grafana, GitLab, OpenCloud, Vaultwarden): use their dark theme; where custom CSS is allowed, set Plex, the warm greys, the wordmark and `accent` for focus only.
