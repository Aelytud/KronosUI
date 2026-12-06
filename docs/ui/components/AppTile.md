# AppTile

An app in a launcher: its mark, name and one line about it. The whole tile opens the app; a star pins it to favourites. Without an image the mark is drawn from the name (two letters on a hue picked from the name), so a grid of self-hosted apps still looks deliberate.

```svelte
<script>
  import { AppTile } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` (required) | `string` | – |  |
| `description` | `string` | – |  |
| `href` | `string` | – |  |
| `image` | `string` | – | Logo URL; falls back to the generated mark. |
| `icon` | `IconName \| RailIconName` | – | Or an icon from the set instead of letters. |
| `hue` | `number` | – | Hue 0–360 for the generated mark; derived from the name when unset. |
| `external` | `boolean` | `false` | Opens in a new tab and shows the external arrow. |
| `favorite` | `boolean` | – |  |
| `onfavorite` | `(next: boolean) => void` | – |  |
| `meta` | `string` | – | Small line under the description: "Running · 2 sessions". |
| `disabled` | `boolean` | `false` | The app cannot be opened right now. |
| `size` | `'md' \| 'lg'` | `'md'` |  |
| `onclick` | `(e: MouseEvent) => void` | – |  |
| `actions` | `Snippet` | – | Extra actions shown on hover, e.g. a menu button. |
| `class` | `string` | `''` |  |
