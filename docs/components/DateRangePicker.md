# DateRangePicker

The range control for dashboards and logs: a button showing `25 Nov – 2 Dec`. The panel attaches to the button like every dropdown, with presets on the left and two months side by side.

- **Drag:** press on a day, hold and move forwards or backwards — across both months — and release. The band follows the pointer live.
- **Click, click:** the first click sets the start; moving the pointer previews the band in a lighter tone with the hovered day outlined; the second click sets the end, in either direction.
- Start and end are `inverse` squares; every day between them sits on a clearly visible band (`inverse` at 20 %) in 500, so the whole range reads at a glance.
- Footer: the ISO range, Cancel and Apply (Ctrl/⌘ + Enter). Presets: last 24 hours, 7, 30, 90 days. Days after today are disabled.

Example: [`examples/DateRangePicker.html`](../../examples/DateRangePicker.html)
