# IconRail

The far-left app switcher: logo, one 18px icon per app, settings at the bottom; the active app gets a 3px `accent` marker with a soft `glow` at the window edge.

- The only place where navigation uses icons. Every item has its label (and shortcut, if any) as Tooltip on the right, plus `aria-label`.
- `alert` adds a small `warning` square when something in that app needs attention.
- Width `rail-width` (56px). Combine with a secondary Sidebar for apps that have sections, or use it alone for single-view apps (`.u-app.no-sidebar`).

Example: [`examples/IconRail.html`](../../examples/IconRail.html)
