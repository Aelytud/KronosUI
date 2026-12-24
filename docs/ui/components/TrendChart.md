# TrendChart

A small history that fills its card: area and line, lowest and highest value, readout on hover.

```svelte
<script>
  import { TrendChart } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `values` (required) | `number[]` | – |  |
| `labels` | `string[]` | `[]` |  |
| `unit` | `string` | `''` |  |
| `label` (required) | `string` | – |  |
| `threshold` | `number` | – | Draw a dashed line at this value (a limit, a target). |
