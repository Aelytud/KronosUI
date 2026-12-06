# Skeleton

Placeholders in the shape of the content that is coming, so the layout never jumps when data arrives.

- **Built in:** pass `loading` to `Table` (real header, `loadingRows` skeleton rows with varied widths, numbers right-aligned), `Kpi`, `KeyValue`, `AreaChart` / `BarChart` (axis stubs, grid lines and a plot block) and `Panel` (adds a LoadingBar).
- **On its own:** `Skeleton({ shape: 'text' | 'block' | 'circle', lines, width, height })`. Text lines vary their width and the last line is shorter, like real text.
- **Timing:** nothing shows for the first 250 ms, so fast loads never flash; then the placeholders fade in and a soft highlight passes over them every 1.6 s. With reduced motion they stay still.
- `bg-200` blocks, `radius-sm`, 10px bars for text. Labels that are already known (column names, KPI titles, field labels) stay real text.
- Use skeletons for the first load of a view. For refreshing data that is already shown, keep the old values and show a LoadingBar instead.

Example: [`examples/Skeleton.html`](../../examples/Skeleton.html)
