# UserRow

A compact person row (avatar, name, email) for menus and pickers; clickable when `onclick` is set.

```svelte
<script>
  import { UserRow } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` (required) | `string` | – |  |
| `email` | `string` | – |  |
| `onclick` | `() => void` | – |  |
