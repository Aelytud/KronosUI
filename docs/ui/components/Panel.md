# Panel

A titled cell of a dashboard board. Boards are `.u-board` grids with 1px `line` gaps, so panels are separated like a printed table, not floating cards.

- Title 13px 500 (a label, not a heading). Put range or source into the title (“Availability, 90 days”); `aside` is for a control such as a Segmented range, not for extra text.
- `menu` adds a `···` button at the right of the header that fades in when the pointer is on the panel or focus is inside it (View, Explore in Grafana, Copy link, Download CSV). It stays visible while its menu is open.
- Span cells with `gridColumn`. Keep one dominant chart per board.

Example: [`examples/Panel.html`](../../examples/Panel.html)
