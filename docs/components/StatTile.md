# StatTile

One number with its context: what it is, the value, a line under it and an optional trend or fill bar. Used for area tiles on a home page, resource use on a server (2.1 / 4 GB), or a sensor on a dashboard. Moving along the trend scrubs it (value and time under the pointer, from `format` and `labels`); numbers count to new values.

```svelte
<script>
  import { StatTile } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` (required) | `string` | – |  |
| `icon` | `IconName \| RailIconName` | – |  |
| `value` (required) | `string \| number` | – |  |
| `unit` | `string` | – |  |
| `sub` | `string` | – | Context under the value: "5 of 6 devices online". |
| `trend` | `number[]` | – | Draws a smooth trend along the bottom of the tile. |
| `labels` | `string[]` | – | Time (or other) label per trend point, shown while scrubbing. |
| `format` | `(v: number) => string` | – | Formats a trend value for the scrub readout; defaults to a rounded number + unit. |
| `fill` | `number` | – | 0..1: a fill bar instead of a trend, e.g. memory used of its limit. |
| `tone` | `Tone` | – | Colours the value and the trend or bar; leave unset for normal. |
| `href` | `string` | – |  |
| `onclick` | `() => void` | – |  |
| `loading` | `boolean` | `false` |  |
| `aside` | `Snippet` | – | Extra content on the right of the header, e.g. a menu. |
| `class` | `string` | `''` |  |
