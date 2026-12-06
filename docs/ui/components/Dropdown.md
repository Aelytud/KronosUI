# Dropdown

Kept for compatibility: the menu now floats 6px below the trigger in every case.

```svelte
<script>
  import { Dropdown } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` (required) | `MenuItem[]` | – |  |
| `align` | `'start' \| 'end'` | `'start'` |  |
| `attached` | `boolean` | `true` | Kept for compatibility: the menu now floats 6px below the trigger in every case. |
| `open` | `boolean` | `false` |  |
| `onselect` | `(item: MenuItem) => void` | – |  |
| `trigger` (required) | `Snippet<[{ open: boolean; toggle: () => void }]>` | – |  |
