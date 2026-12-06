# CronInput

A cron schedule in five fields, with presets, a plain-English reading and the next three runs, so nobody has to guess what "0 4 * * 1" does.

```svelte
<script>
  import { CronInput } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` (required) | `string` | – |  |
| `onchange` | `(value: string) => void` | – |  |
| `label` | `string` | `'Schedule'` |  |
| `presets` | `{ label: string; value: string }[]` | `[ { label: 'Every 15 min', value: '*/15 * * * *' }, { label: 'Hourly', value: '0 * * * *' }, { label: 'Daily 04:00', value: '0 4 * * *' }, { label: 'Weekly', value: '0 4 * * 1' }, { label: 'Monthly', value: '0 4 1 * *' } ]` |  |
| `formatRun` | `(d: Date) => string` | `(d) => d.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })` | Format for the next runs; defaults to weekday, date and time. |
| `class` | `string` | `''` |  |
