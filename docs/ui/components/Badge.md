# Badge

Cloudflare (Kumo) Badge: a 20 px pill, 12/16 medium. - `neutral`: filled grey ("Last 24 hours") - `outline`: ringed on the surface ("● Enabled", "Build", "main") - `dashed`: dashed ring, 11 px, for nav markers ("Beta", "New") - `info` · `success` · `warning` · `danger`: tinted fill, toned text `dot` is kept for compatibility and draws nothing: badges carry no dots.

```svelte
<script>
  import { Badge } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `tone` | `'neutral' \| 'outline' \| 'dashed' \| Tone` | `'neutral'` |  |
| `dot` | `boolean \| Tone \| 'neutral'` | `false` |  |
| `title` | `string` | – |  |
| `class` | `string` | `''` |  |
| `children` | `Snippet` | – |  |
