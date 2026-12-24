# NotificationCenter

The bell in the top bar. The unread count sits next to it as a number and the bell rings when something new arrives. The popover groups what happened by day, newest first, as flat rows split by hairlines; unread rows are in full ink, read ones step back. Each row can be marked read or unread, or dismissed, from its hover actions or the keyboard (r, Delete).

```svelte
<script>
  import { NotificationCenter } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` (required) | `NotificationItem[]` | – |  |
| `onread` | `(ids: string[]) => void` | – | Called with ids the reader marked read (one, or all unread). |
| `onunread` | `(id: string) => void` | – | Called with an id the reader marked unread again. |
| `ondismiss` | `(ids: string[]) => void` | – | Called with ids the reader dismissed; omit to hide dismissing. |
| `href` | `string` | – | "View all" target, e.g. an alerts or activity page. |
| `settingsHref` | `string` | – | Link to notification settings, shown as a gear in the header. |
| `onnavigate` | `(href: string) => void` | – | Follow an item's href; defaults to a plain navigation. |
| `class` | `string` | `''` |  |
- Entries run edge to edge with 16px padding. The actions of an entry take the place of its time on hover.
