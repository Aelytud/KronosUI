# EntityTile

One device or scene of a home as a big rounded tile. A switch toggles on tap, a level gets the drag bar, a thermostat the stepper, a sensor reads out, an action runs once. When on, the icon takes the colour of the entity.

```svelte
<script>
  import { EntityTile } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` (required) | `string` | – |  |
| `icon` (required) | `IconName \| RailIconName` | – |  |
| `kind` | `'toggle' \| 'level' \| 'climate' \| 'sensor' \| 'action'` | `'toggle'` |  |
| `on` | `boolean` | `false` |  |
| `level` | `number` | `100` | 0-100, for a level. |
| `target` | `number` | `20` | Target and measured temperature, for a thermostat. |
| `current` | `number \| null` | `null` |  |
| `state` | `string` | – | State or reading: "On", "21.4 °C". Derived for switches, levels and thermostats. |
| `area` | `string` | `''` | Room or group, under the name. |
| `hue` | `number \| null` | `null` | Hue 0-360 while on; unset is warm white. |
| `tone` | `Tone` | – | Colours the reading of a sensor. |
| `trend` | `number[]` | – | Small trend under the reading of a sensor. |
| `unavailable` | `boolean` | `false` |  |
| `busy` | `boolean` | `false` | Waiting for the device, or running the action. |
| `fill` | `boolean` | `false` | Fill the space it is given instead of a fixed minimum. |
| `compact` | `boolean` | `false` | Same parts, less padding and smaller controls. |
| `ontoggle` | `(on: boolean) => void` | – |  |
| `onlevel` | `(level: number) => void` | – |  |
| `ontarget` | `(target: number) => void` | – |  |
| `onaction` | `() => void` | – |  |
