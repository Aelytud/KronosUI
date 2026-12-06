# NavItem

Leading 16px icon (top level only; nested items are text only).

```svelte
<script>
  import { NavItem } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `id` | `string` | – |  |
| `href` | `string` | – |  |
| `active` | `boolean` | `false` |  |
| `count` | `number` | – |  |
| `shortcut` | `string` | – |  |
| `label` | `string` | – |  |
| `badge` | `string` | – |  |
| `onclick` | `() => void` | – |  |
| `icon` | `RailIconName` | – | Leading 16px icon (top level only; nested items are text only). |
| `sub` | `string` | – | Second line under the label, 10.5px muted. |
| `items` | `NavItemDef[]` | – | Nested pages: turns the item into a collapsible group. |
| `open` | `boolean` | – | Open state of a group; bindable. Defaults to open when a child is active. |
| `nested` | `boolean` | `false` | Set by a parent group; renders the compact nested style. |
| `children` | `Snippet` | – |  |
