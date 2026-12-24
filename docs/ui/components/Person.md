# Person

A person or group in one line: picture, name and a quiet second line.

```svelte
<script>
  import { Person } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` (required) | `string` | – |  |
| `sub` | `string` | – |  |
| `email` | `string` | – |  |
| `kind` | `'user' \| 'group'` | `'user'` |  |
| `size` | `number` | `24` |  |
