# Drawer

A sheet that slides in from the side: details, edit forms and settings that keep the page behind in view.

```svelte
<script>
  import { Drawer } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` (required) | `string` | – |  |
| `description` | `string` | – |  |
| `open` (bindable) | `boolean` | `false` |  |
| `side` | `'right' \| 'left'` | `'right'` |  |
| `size` | `'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` |  |
| `width` | `string` | – | Instead of `size`. |
| `modal` | `boolean` | `true` | `false`: no scrim, the page behind stays bright and usable, a press on it does not close the drawer. |
| `phone` | `'full' \| 'bottom'` | `'full'` | Up to 720px. `bottom` comes up from the bottom and leaves the top of the page in view. |
| `onclose` | `() => void` | – |  |
| `actions` | `Snippet` | – | Beside the close button. |
| `footer` | `Snippet` | – |  |

Use `modal={false} phone="bottom"` for settings whose effect shows on the page at once.
