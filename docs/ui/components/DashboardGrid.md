# DashboardGrid

Cards on a grid that people arrange themselves. In edit mode they move, change their size, are copied, set up and removed. Below `stackBelow` every card takes the full width.

```svelte
<script>
  import { DashboardGrid, type DashboardItem } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` (required, bindable) | `T[]` | – | `id`, `w`, `h`, optional `minW`, `minH`, `maxW`, `maxH`, and whatever the card needs. |
| `item` (required) | `Snippet<[T, { editing, w, h, stacked }]>` | – | The card. It cannot be used while editing. |
| `free` | `boolean` | `false` | Every card has its own place (`x`, `y`) and the others make room. Otherwise they follow each other in the order of `items`. |
| `gravity` | `boolean` | `true` | On a free grid cards move up into empty space. |
| `editing` | `boolean` | `false` |  |
| `columns` | `number` | `12` |  |
| `rowHeight`, `gap` | `number` | `56`, `16` | In px. |
| `stackBelow` | `number` | `720` | Width of the grid, not of the window. |
| `name` | `(item) => string` | the id | Read out, so give it a name people know. |
| `onchange` | `(items) => void` | – | After each finished move, resize or removal. |
| `onremove` | `(item) => void` | – | Shows the remove button. The item is taken out of `items` by the grid. |
| `onedit` | `(item) => void` | – | Shows a button for the settings of a card. |
| `editable` | `(item) => boolean` | all | Cards without settings get no such button. |
| `onduplicate` | `(item) => void` | – | Shows a button for a copy. The page adds the copy. |
| `labels` | `Partial<DashboardGridLabels>` | English |  |

- Mouse: drag anywhere on the card, pull the corner to resize.
- Touch: drag the tab on the upper edge. A finger anywhere else scrolls the page.
- A card with `auto` is as high as what it holds. Small rows (`rowHeight` 8) keep the space below it even.
- On a phone a free grid becomes one column, read from the top. Sorting it there sets `order` and leaves the places alone.
- Escape during a drag puts everything back. Near the edge of the page a drag scrolls along.
- Keyboard: arrows move, Shift and arrows resize, D copies, Delete removes.
- The frame in edit mode takes the radius of the card under it.
