# Calendar

Month grid used by `DatePicker` and `DateRangePicker`: pick a day, or a range with `range`. Days outside `min`/`max` are disabled; arrow keys move, Enter picks.

```svelte
<script>
  import { Calendar } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `Date \| null` | `null` |  |
| `range` | `[Date \| null, Date \| null]` | – |  |
| `today` | `Date` | `new Date()` |  |
| `min` | `Date` | – |  |
| `max` | `Date` | – |  |
| `offset` | `number` | `0` |  |
| `hidePrev` | `boolean` | `false` |  |
| `hideNext` | `boolean` | `false` |  |
| `onpick` | `(date: Date) => void` | – |  |
| `onhover` | `(date: Date \| null) => void` | – |  |
| `readonly` | `boolean` | `false` | For reading only: the days are no buttons. |
| `wide` | `boolean` | `false` | As wide as its place. |
