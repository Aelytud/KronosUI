# EntityTile

A thing in a home or a lab: a light, a plug, a sensor, a scene. The icon switches it, the tile opens its details, and a dimmable entity carries a level bar to drag. When on, the tile takes the entity's colour, so a room full of lights reads at a glance.

```svelte
<script>
  import { EntityTile } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` (required) | `string` | – |  |
| `icon` (required) | `IconName \| RailIconName` | – |  |
| `kind` | `'toggle' \| 'dimmer' \| 'sensor' \| 'action'` | `'toggle'` | toggle: on/off. dimmer: on/off plus a level. sensor: read only. action: runs once (a scene). |
| `on` | `boolean` | `false` |  |
| `level` | `number` | `100` | 0–100 for a dimmer. |
| `state` | `string` | – | State text under the name; derived from on/level when unset. |
| `area` | `string` | – | Area or group: "Living room". |
| `hue` | `number` | – | Hue 0–360 when on: warm white is about 38. Unset uses the accent. |
| `tone` | `Tone` | – | For sensors: colours the state, e.g. warning when humidity is high. |
| `trend` | `number[]` | – | For sensors: a small trend under the state. |
| `unavailable` | `boolean` | `false` |  |
| `busy` | `boolean` | `false` | Running an action or waiting for the device to confirm. |
| `ontoggle` | `(on: boolean) => void` | – |  |
| `onlevel` | `(level: number) => void` | – |  |
| `onaction` | `() => void` | – |  |
| `onopen` | `() => void` | – | Clicking the tile body opens details; without it the body toggles too. |
| `class` | `string` | `''` |  |
