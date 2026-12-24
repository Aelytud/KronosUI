# EnergyFlow

The power of a home drawn to scale: every solar array, battery and the grid on the left, everything that uses, stores or buys power on the right. Any number of each. Entries with 0 W stay visible without a stream.

```svelte
<script>
  import { EnergyFlow } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `sources` (required) | `EnergyPart[]` | – |  |
| `uses` (required) | `EnergyPart[]` | – |  |
| `label` | `string` | `'Power flow'` |  |
| `scale` | `number` | `190` | Height of the bar in the middle, which stands for all power flowing. |
| `fit` | `number` | – | Height of the whole diagram; the bar shrinks until everything fits. Wins over `scale`. |
| `class` | `string` | `''` |  |
