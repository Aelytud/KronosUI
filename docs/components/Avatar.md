# Avatar

A person: their picture when there is one, initials in a ringed circle until it loads and when there is none. With an `email` the picture comes from Gravatar by default (`gravatar={false}` turns that off); `src` sets one directly.

```svelte
<script>
  import { Avatar } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` (required) | `string` | – | Name to derive initials and the accessible label from. |
| `initials` | `string` | – | Override the derived initials (max two letters). |
| `email` | `string` | – | Looks the picture up on Gravatar. |
| `src` | `string` | – | Picture URL; wins over Gravatar. |
| `gravatar` | `boolean` | `true` |  |
| `size` | `number` | `32` |  |
| `class` | `string` | `''` |  |
