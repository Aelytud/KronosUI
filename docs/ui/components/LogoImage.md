# LogoImage

Logo of an app, a template or a game: the first picture that loads, then the brand mark, then a line icon. Black one-colour logos turn white on dark.

```svelte
<script>
  import { LogoImage } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `sources` | `string[]` | `[]` | Addresses to try in order. |
| `brand` | `BrandIcon \| null` | `null` |  |
| `icon` | `RailIconName` | `'window'` | Last resort. |
| `fallback` | `Snippet` | – | Replaces brand mark and icon. |
| `size` | `number` | `20` |  |
| `box` | `number` | `0` | Square box around the logo in px; 0 for none. |
| `radius` | `number` | `10` |  |
| `dark` | `boolean` | – | Black one-colour logos turn white on dark; follows the theme by default. |
| `class` | `string` | `''` |  |
