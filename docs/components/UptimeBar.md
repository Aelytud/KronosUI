# UptimeBar

90 daily ticks per service with its percentage. Days are `'up' | 'degraded' | 'down' | 'none'` or objects `{ state, duration, uptime, note }`.

- Hovering slides through the days: the day under the pointer lifts slightly, all others fade, and a tooltip names the date, the state (as a Status) and what happened (“23 min down · 98.40 %”).
- `end` sets the last day (default today); the axis says how far back it goes.
- Healthy days are `success` at 70 %, so the rare bad day stands out.

Example: [`examples/UptimeBar.html`](../../examples/UptimeBar.html)
