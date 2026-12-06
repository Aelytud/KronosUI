# ListSkeleton

Placeholder rows for a list that has not loaded: a title, an optional second line and a value on the right, separated like the real rows.

```svelte
<script>
  import { ListSkeleton } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `rows` | `number` | `4` |  |
| `sub` | `boolean` | `true` | Second, muted line under each title. |
| `value` | `boolean` | `true` | A value at the right end of each row. |
| `icon` | `boolean` | `false` | A square icon slot at the start. |
