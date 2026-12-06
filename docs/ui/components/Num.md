# Num

Count to a new number instead of jumping (live values). Numbers only.

```svelte
<script>
  import { Num } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` (required) | `string \| number` | – |  |
| `unit` | `string` | – |  |
| `animate` | `boolean` | `false` | Count to a new number instead of jumping (live values). Numbers only. |
| `format` | `(n: number) => string` | – | Formats the (tweened) number; default rounds to the digits of `value`. |
