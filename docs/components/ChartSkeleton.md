# ChartSkeleton

The shape of a chart before its data arrives: y labels on the gridlines, a ghost series (line, mirrored pair or bars), x labels and the legend. Everything shares one sweep, so the whole chart shimmers as a unit.

```svelte
<script>
  import { ChartSkeleton } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `kind` | `'line' \| 'mirror' \| 'bars'` | `'line'` |  |
| `height` | `number` | `240` |  |
| `series` | `number` | `2` | Legend rows under the plot; 0 hides the legend. |
| `legend` | `'table' \| 'line' \| false` | `'table'` | Legend as the stats table (Name · Min · Mean · p95 · Max · Last) or a single line. |
| `seed` | `number` | `7` |  |
