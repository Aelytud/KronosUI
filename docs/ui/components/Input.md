# Input

Text field with the label above, optional leading icon and a trailing `suffix` for units.

- Always a visible label (except filter fields in toolbars). Placeholder = an example value, never the label.
- `mono` for machine values: hostnames, IPs, IDs, sizes. Units go in `suffix` (`GB`), not in the value.
- Mark the rare non-required field `optional`. No asterisks.
- `error` replaces the hint: what happened + what to do. Border turns `danger`.
- `hotkey` focuses the field (`/` for filters, `mod+k` for search). Fields get no tooltip: the key is listed in the command menu.
- Hover only brightens the border one step (`control-border-hover`); focus takes `control-border-active`.
- `large` for the one field a page is about, such as the search page.

Example: [`examples/Input.html`](../../examples/Input.html)
