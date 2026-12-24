# LevelBar

A level (brightness, volume, blinds) as a wide bar. Dragging moves it by as much as the finger moves, a tap sets it. The new level holds until the device reports it.

```svelte
<script>
  import { LevelBar } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` (required) | `number` | – | 0-100. |
| `label` (required) | `string` | – | What the bar changes, for screen readers: "Desk lamp brightness". |
| `onchange` | `(value: number) => void` | – |  |
| `height` | `number` | – | Fixed height; without one the bar fills its parent and turns vertical when taller than wide. |
