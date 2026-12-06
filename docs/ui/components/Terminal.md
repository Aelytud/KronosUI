# Terminal

A server console: output with ANSI colours, a prompt with history (↑ ↓), and scroll that follows new lines until the reader scrolls up. Built for game-server panels, container exec and host shells.

```svelte
<script>
  import { Terminal } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `lines` (required) | `string[]` | – | Output lines; may contain ANSI escapes. Append to stream. |
| `onsubmit` | `(command: string) => void` | – | Called with the command; omit for a read-only console. |
| `prompt` | `string` | `'$'` | Text before the input, e.g. "container@pterodactyl~". |
| `placeholder` | `string` | `'Type a command'` |  |
| `limit` | `number` | `2000` | Keep at most this many lines in the DOM. |
| `height` | `number \| string` | `420` |  |
| `disabled` | `boolean` | `false` | Disables the input, e.g. while the server is offline. |
| `disabledText` | `string` | `'Console is not connected'` | Shown in the input when disabled. |
| `history` | `string[]` | `[]` | Earlier commands, newest last; ↑ walks back through them. |
| `class` | `string` | `''` |  |
