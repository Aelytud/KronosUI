# Section

A titled block inside a page or inspector: title on the left, an optional `aside` (text or actions) on the right, content below.

```svelte
<script>
  import { Section } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` (required) | `string` | – |  |
| `aside` | `Snippet \| string` | – |  |
| `children` | `Snippet` | – |  |
