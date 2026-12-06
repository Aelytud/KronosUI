# Sparkline

A tiny inline trend, as a line or bars, sized to the text around it. `target` draws a reference line; `tone` colours it when the value is out of range.

```svelte
<script>
  import { Sparkline } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `data` (required) | `number[]` | – |  |
| `kind` | `'line' \| 'bars'` | `'line'` |  |
| `min` | `number` | – |  |
| `target` | `number` | – |  |
| `tone` | `Tone` | – |  |
| `width` | `number` | `104` |  |
| `height` | `number` | `24` |  |
| `label` | `string` | `'Trend'` |  |
