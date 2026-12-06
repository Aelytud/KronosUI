# AccountPanel

The signed-in person: avatar, name and a second line, with a popover for the account, the theme and signing out. In the sidebar it sits at the foot and opens upward; in the top bar only the avatar shows and the popover drops down from the right edge.

```svelte
<script>
  import { AccountPanel } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` (required) | `string` | – |  |
| `sub` | `string` | – | Second line, e.g. the username or "admins · fra-01". |
| `email` | `string` | – |  |
| `collapsed` | `boolean` | `false` |  |
| `items` | `MenuItem[]` | `[]` | Rows of the popover under the theme picker. |
| `themes` | `boolean` | `true` | Show the theme picker in the popover. |
| `settingsHref` | `string` | – | Icon button next to the name, e.g. settings. |
| `placement` | `'sidebar' \| 'topbar'` | `'sidebar'` | sidebar: full row at the foot of the sidebar. topbar: avatar only, popover drops down to the right edge. |
