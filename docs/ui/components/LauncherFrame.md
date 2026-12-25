# LauncherFrame

Frame of a start page (Autoland, Keto): no sidebar, a slim bar with the app on the left and the person on the right, the page on one sheet.

```svelte
<script>
  import { LauncherFrame } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` (required) | `string` | – |  |
| `sub` | `string` | – | Quiet text behind the name, e.g. the domain. |
| `logo` | `string` | `'/logo.svg'` |  |
| `href` | `string` | `'/'` |  |
| `principal` | `{ username: string; displayName?: string \| null; email?: string \| null } \| null` | – |  |
| `accountItems` | `MenuItem[]` | `[]` |  |
| `actions` | `Snippet` | – | Buttons between the name and the account. |
| `ground` | `Snippet` | – | Drawing at the foot of the sheet, usually an AsciiLayer. |
| `groundHeight` | `string` | – |  |
| `backdrop` | `Snippet` | – | Picture or colour behind the whole sheet; the bar on top turns translucent. |
| `children` | `Snippet` | – |  |
