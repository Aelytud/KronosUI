# DitherImage

A picture shown through an ordered-dither filter: the image is sampled on a coarse grid and each cell is lit or not against a 4x4 Bayer matrix, which gives the crosshatched newsprint look. With `animate` slow waves of light drift through it. Covers its box like `object-fit: cover`. Without `src` it paints a generated cloudscape. Colours come from the theme (`--ink` on transparent).

```svelte
<script>
  import { DitherImage } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `src` | `string` | – | Image URL (same origin or CORS enabled). |
| `pitch` | `number` | `3` | Cell size in CSS px. |
| `exposure` | `number` | `0` | Lift or drop the midtones, -1..1. |
| `contrast` | `number` | `1.15` | Steepen the tones, 0.5..2. |
| `gamma` | `number` | `1` | Tone curve: above 1 darkens the midtones (moodier), below 1 lifts them. |
| `animate` | `boolean` | `false` | Let the picture breathe: slow waves of light drift through it, like wind and haze. |
| `seed` | `number` | `7` | Seed for the generated clouds. |
| `class` | `string` | `''` |  |
