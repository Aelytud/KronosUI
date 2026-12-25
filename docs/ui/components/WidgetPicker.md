# WidgetPicker

Drawer to add a card to a [DashboardGrid](DashboardGrid.md) or to change one: choose by looking at real cards, then set it up next to a live preview.

```svelte
<script>
  import { WidgetPicker, type WidgetOption } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `open` (required, bindable) | `boolean` | – |  |
| `options` (required) | `WidgetOption[]` | – | `kind`, `label`, `description`, `w`, `h`, optional `group`. Options of a group stand together. |
| `picked` (required, bindable) | `WidgetOption \| null` | – | `null` shows the list. |
| `editing` | `boolean` | `false` | Changes a card that is already there: no list and no way back to it. |
| `title`, `description` | `string` | `'Add a widget'` | Heading of the list. A chosen option brings its own. |
| `preview` (required) | `Snippet<[option]>` | – | The card before it is set up, in the list. |
| `live` (required) | `Snippet<[option]>` | – | The card with the values of the form. |
| `form` (required) | `Snippet<[option]>` | – | Fields of the chosen option. |
| `canSave` | `boolean` | `true` |  |
| `autosave` | `boolean` | `false` | While editing every change already counts: "Done" instead of "Save", and `onsave` is not called. |
| `onreset`, `canReset` | `(option) => void`, `boolean` | –, `true` | Button "Reset settings" while editing. |
| `addLabel` | `string` | `'Add'` |  |
| `onpick` | `(option) => void` | – | Set the form back to its defaults here. |
| `onsave` (required) | `(option) => void` | – | Close it by setting `open` to `false`. |

Previews are drawn with [ScaledPreview](ScaledPreview.md) and cannot be clicked. On phones the preview stands above the form.
