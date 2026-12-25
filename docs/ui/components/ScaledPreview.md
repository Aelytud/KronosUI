# ScaledPreview

A real card, drawn at the size it has on a DashboardGrid and scaled down to fit into a box. It shows live data but cannot be clicked.

```svelte
<script>
  import { ScaledPreview } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `w`, `h` (required) | `number` | – | Size in grid columns and rows. |
| `maxWidth`, `maxHeight` (required) | `number` | – | In px. It never gets wider than its parent, whatever `maxWidth` says. |
| `colWidth` | `number` | `76` | Width of one column in px. |
| `rowHeight` | `number` | `56` | Height of one row in px. |
| `gap` | `number` | `16` |  |
| `children` (required) | `Snippet` | – |  |
