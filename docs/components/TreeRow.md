# TreeRow

One row of an indented tree (API routes, file paths): depth guides, an optional method tag and a muted meta text on the right.

```svelte
<script>
  import { TreeRow } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `depth` | `number` | `0` |  |
| `lastChild` | `boolean` | `false` |  |
| `method` | `string` | – |  |
| `meta` | `string` | – |  |
| `active` | `boolean` | `false` |  |
| `muted` | `boolean` | `false` |  |
| `onclick` | `() => void` | – |  |
| `children` | `Snippet` | – |  |
