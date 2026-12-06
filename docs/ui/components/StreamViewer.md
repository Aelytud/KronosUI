# StreamViewer

The frame around a streamed desktop or app: the stream fills it, a toolbar floats on one edge and folds into a handle so it never covers the work, and fullscreen is one key away. The stream itself (iframe, canvas, video) is the children.

```svelte
<script>
  import { StreamViewer } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `children` (required) | `Snippet` | – | The stream element. |
| `title` | `string` | – |  |
| `tools` | `StreamTool[]` | `[]` |  |
| `latency` | `number \| null` | `null` | Connection quality, drawn as the latency next to the title. |
| `status` | `'connecting' \| 'connected' \| 'reconnecting' \| 'disconnected'` | `'connected'` | Overlay while connecting or after a drop. |
| `onreconnect` | `() => void` | – |  |
| `edge` | `'left' \| 'right' \| 'top'` | `'left'` | Edge the toolbar sits on. |
| `height` | `string` | `'560px'` |  |
| `class` | `string` | `''` |  |
