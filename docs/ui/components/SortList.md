# SortList

A list whose rows move by dragging the handle, or with the arrow keys while the handle has the focus. Each move is read out.

```svelte
<script>
  import { SortList } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` (required) | `T[]` | – |  |
| `key` (required) | `(item) => string` | – |  |
| `name` (required) | `(item) => string` | – | For the handle and the announcement. |
| `label` (required) | `string` | – | Name of the list. |
| `onmove` (required) | `(from, to) => void` | – | The page moves the item. Called while dragging, so save with a delay. |
| `row` (required) | `Snippet<[T, index]>` | – |  |
| `rowHeight` | `number` | `44` | Height of the part of a row that the handle belongs to. |
