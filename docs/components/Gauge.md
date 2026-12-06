# Gauge

A 270° arc for one bounded number: CPU of a server against its limit, humidity, a battery. The arc turns warning and danger past the given thresholds, so the tone always means something.

```svelte
<script>
  import { Gauge } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` (required) | `number \| null` | – |  |
| `min` | `number` | `0` |  |
| `max` | `number` | `100` |  |
| `label` | `string` | – |  |
| `unit` | `string` | – |  |
| `sub` | `string` | – | Under the value: "of 4 GB". |
| `warnAt` | `number` | `0.8` | Fractions of the range (0..1) where the arc turns warning, then danger. |
| `dangerAt` | `number` | `0.95` |  |
| `tone` | `Tone` | – | Force a tone instead of the thresholds. |
| `size` | `number` | `132` |  |
| `format` | `(v: number) => string` | `(v) => String(Math.round(v))` |  |
| `loading` | `boolean` | `false` |  |
| `class` | `string` | `''` |  |
