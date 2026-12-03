# MetricList

The headline numbers of a dashboard as a list that explains itself, instead of a row of big figures.

- Each row: the metric in 14px 500 with one line saying exactly what it measures (“opnsense igc0, last 24 h”), a trend (up to 104px wide, shrinks with the panel), the current value at 16px with its unit, and the change against a named period below it.
- Lives in a Panel (“Key metrics”) next to the main chart, so it is part of the board, not a banner above it.
- Trends are a smooth line with a soft fill and an end dot by default. `trendKind: 'bars'` suits discrete counts (backups, uptime per day): one bar per bucket, the newest solid, and every bar below `trendTarget` in danger. `trendMin` sets the floor so small differences stay visible.
- `status` adds a quiet Status glyph before the label when the metric is in trouble.
- Prefer it over KpiStrip on dashboards; keep KpiStrip for a single reporting view where three numbers really are the whole story.

Example: [`examples/MetricList.html`](../../examples/MetricList.html)
