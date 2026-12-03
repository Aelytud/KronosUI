# KpiStrip

> On dashboards use **MetricList** in a Panel instead: a row of large numbers with small captions reads as a template. KpiStrip is for a single reporting view where three numbers are the whole story.

The headline numbers of a dashboard in one ruled row: label with a small sparkline on its right, then the figure in Plex Sans Condensed, then the delta or a note.

- 3–5 KPIs. Divided by hairlines, never boxed.
- The unit is part of the figure: same size, same colour (`99.98 %`, `1,284/min`).
- The delta line is one style (13px `ink-muted`); only its arrow is coloured, by meaning: `goodWhen: 'down'` for power, errors, latency. Always name the period (“vs yesterday”).
- A KPI without a trend gets a `note` instead (“1 failed · pbs-01 to nas-01”).

Example: [`examples/KpiStrip.html`](../../examples/KpiStrip.html)
