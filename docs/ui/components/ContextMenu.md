# ContextMenu

Menu for the wrapped area on a right click, a long press, Shift+F10 or the menu key.

```svelte
<script>
  import { ContextMenu } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `MenuItem[]` | `[]` |  |
| `itemsFor` | `(target) => MenuItem[]` | – | Builds the menu from the element that was pressed. |
| `disabled` | `boolean` | `false` |  |

Where there is no entry, and in text fields, the menu of the browser opens as usual.
