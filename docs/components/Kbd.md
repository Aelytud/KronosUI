# Kbd

A key or combo as mono text in the surrounding size. `combo` (`mod+k`, `g h`, `mod+enter`) draws platform glyphs: ⌘ on macOS, `Ctrl+K` elsewhere. Never a key-cap box.

```svelte
<script>
  import { Kbd } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `combo` | `string` | – |  |
| `class` | `string` | `''` |  |
| `title` | `string` | – |  |
| `children` | `Snippet` | – |  |
