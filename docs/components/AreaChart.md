# AreaChart (TimeSeries)

The time-series panel: up to five series in `series-1…5`, thresholds, annotations and a legend table. Also exported as `Kronos.TimeSeries`.

- `series: [{ name, data, muted?, color? }]` — `muted` makes a dashed `data-muted` comparison line without wash.
- `labels` (sparse x labels), `tipLabel(i)` for the exact time in the tooltip, `unit` on ticks and values.
- `thresholds: [{ value, tone: 'warning' | 'danger', label }]`, `annotations: [{ at, label }]`.
- `legend: 'table' | false` — the table (Min, Mean, Max, Last) is on by default for several series or thresholds. Hover a row to focus a series, click to show only it, Ctrl/⌘-click to toggle.
- Linear lines, no smoothing, no glow, no end dot: the newest value is in the legend's Last column.
- With no data (`series: []` or empty arrays) the plot area shows a faint grain field and one sentence (`emptyTitle`, default “No data in this range.”, plus `emptyDescription`). BarChart does the same.

Example: [`examples/AreaChart.html`](../../examples/AreaChart.html)
