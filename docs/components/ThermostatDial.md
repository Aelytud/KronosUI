# ThermostatDial

Set a target temperature by dragging the handle around the dial, with the arrow keys, or with − and +. The current reading sits under the target; the arc fills to the target, warm when heating and cool when cooling, and a tick marks the current reading.

```svelte
<script>
  import { ThermostatDial } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `target` (required) | `number` | – |  |
| `current` | `number \| null` | `null` | The measured temperature; null while unknown. |
| `min` | `number` | `7` |  |
| `max` | `number` | `30` |  |
| `step` | `number` | `0.5` |  |
| `unit` | `string` | `'°C'` |  |
| `mode` | `'heat' \| 'cool' \| 'auto' \| 'off'` | `'heat'` |  |
| `action` | `string` | – | What the device is doing now: "Heating", "Idle". |
| `size` | `number` | `240` |  |
| `label` | `string` | `'Target temperature'` |  |
| `onchange` | `(target: number) => void` | – |  |
| `class` | `string` | `''` |  |
