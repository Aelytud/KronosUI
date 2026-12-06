# SignalBars

Wi-Fi signal as UniFi draws it: four rising bars plus the value. Bars fill by strength; only a poor link gets a colour (warning), good links stay ink.

```svelte
<script>
  import { SignalBars } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `dbm` (required) | `number` | – | RSSI in dBm, e.g. -57. |
| `value` | `boolean` | `true` | Show the dBm value next to the bars. |
