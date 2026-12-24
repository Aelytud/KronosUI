# TempStepper

A thermostat: colder, the target, warmer. Quick taps go out as one command, holding a button keeps stepping, a scale shows where the room is and where it is heading.

```svelte
<script>
  import { TempStepper } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `target` (required) | `number` | – |  |
| `current` | `number \| null` | `null` | The measured temperature; null while unknown. |
| `min` | `number` | `5` |  |
| `max` | `number` | `30` |  |
| `size` | `number` | `64` | Diameter of the two buttons. |
| `onchange` | `(target: number) => void` | – |  |
