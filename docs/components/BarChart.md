# BarChart

Buckets over time (CPU per hour, jobs per day), drawn the way Grafana draws bars: a translucent fill that fades downward, a 1.5px solid edge on top, square corners.

- Bars take 80 % of their slot (max 32px). Clean y steps with the unit on each tick, light vertical lines at the labelled x positions.
- `thresholds` add a dashed line, tint the region above it, and colour every bar that crosses it in the threshold tone (fill and edge), like Grafana's "From thresholds" colour scheme.
- Legend row below: the series with its key, then Mean, Max and Last. `legend: false` hides it.
- Hover lights the whole column, brightens the bar and fades the others; the tooltip names the bucket, the series (`series`), the value and the threshold it is above.
- `every` thins the x labels.

Example: [`examples/BarChart.html`](../../examples/BarChart.html)
