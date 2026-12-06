# WorkspaceSwitcher

Cloudflare account switcher: a quiet trigger in the sidebar head that opens a 288px popover with a search row, the list with the current entry checked, and an optional create action. Without `items` it stays a plain button (`onclick`).

```svelte
<script>
  import { WorkspaceSwitcher } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` (required) | `string` | – |  |
| `sub` | `string` | – |  |
| `onclick` | `() => void` | – |  |
| `items` | `SwitcherItem[]` | – | Entries to switch between. Turns the trigger into a popover. |
| `current` | `string` | – | Id of the current entry (checked, highlighted on open). |
| `onselect` | `(id: string, item: SwitcherItem) => void` | – |  |
| `onCreate` | `() => void` | – | Adds the "+ Create" row under a hairline. |
| `createLabel` | `string` | `'Create'` |  |
| `searchable` | `boolean \| 'auto'` | `true` | Search row: always (true), never (false) or from 6 entries on ('auto'). |
| `searchPlaceholder` | `string` | `'Search…'` |  |
| `variant` | `'brand' \| 'crumb'` | `'brand'` | Trigger look: sidebar head (wordmark + sub) or breadcrumb (one label). |
| `align` | `'start' \| 'end'` | `'start'` |  |
| `open` | `boolean` | `false` |  |
| `class` | `string` | `''` |  |
