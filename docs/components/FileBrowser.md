# FileBrowser

Files on a server: a path you can click back through, folders first, sortable columns, multi-select with shift, keyboard navigation, and drop-to-upload. The page owns the data; this draws it and reports what the user asked for.

```svelte
<script>
  import { FileBrowser } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `path` (required) | `string` | – | Current folder, "/" separated: "/plugins/worldedit". |
| `entries` (required) | `FileEntry[]` | – |  |
| `onnavigate` (required) | `(path: string) => void` | – |  |
| `onopen` | `(entry: FileEntry, path: string) => void` | – | A file was opened (double-click or Enter). |
| `menu` | `(entry: FileEntry) => MenuItem[]` | – | Menu for one row: rename, download, delete… |
| `onupload` | `(files: File[]) => void` | – | Files dropped onto the list. |
| `selected` | `string[]` | `[]` | Selected names in the current folder. |
| `bulk` | `Snippet<[string[]]>` | – | Shown above the list when something is selected; gets the names. |
| `toolbar` | `Snippet` | – | Right side of the path bar, e.g. New file / Upload buttons. |
| `loading` | `boolean` | `false` |  |
| `rootLabel` | `string` | `'home'` | Name shown for "/". |
| `class` | `string` | `''` |  |
