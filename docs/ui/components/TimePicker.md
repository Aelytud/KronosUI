# TimePicker

A 24-hour time field with the zone (`03:15 CET`). It opens an attached panel that continues the field: Hour and Minute headings, two scroll columns, and a footer with Now and the keyboard hint.

- `step` sets the minute grid (5, 15, 30). The selected value is a raised `bg-300` cell, scrolled to the middle of its column; picking a value glides it there.
- Columns fade out at the top and bottom edge instead of cutting off half a row. No scrollbars.
- Keys: `↑ ↓` change the value in a column, `← →` switch columns, `Esc` closes.
- Always 24 h, always with zone where it matters (cron-like schedules).

Example: [`examples/TimePicker.html`](../../examples/TimePicker.html)
