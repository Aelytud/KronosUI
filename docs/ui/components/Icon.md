# Icon

'auto' (default) lets CSS pick: regular, or bold where the context sets `--u-icon-r: none; --u-icon-b: inline` (12-14px chevrons, check marks).

```svelte
<script>
  import { Icon } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` (required) | `RailIconName` | – |  |
| `class` | `string` | `''` |  |
| `weight` | `IconWeight` | `'auto'` | 'auto' (default) lets CSS pick: regular, or bold where the context sets `--u-icon-r: none; --u-icon-b: inline` (12-14px chevrons, check marks). |
| `size` | `number` | – | Square size in px. Unset: sized by CSS (16px default). |
