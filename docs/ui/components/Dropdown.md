# Dropdown

A button with a [Menu](Menu.md). It opens 6px below the trigger, or above it where there is more room.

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
