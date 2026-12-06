# SessionCard

A running workspace or desktop session: a live preview, what it is, how long it has run, and what it costs. The preview opens it; the actions sit under it. Starting sessions show progress in place of the preview.

```svelte
<script>
  import { SessionCard } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` (required) | `string` | – |  |
| `detail` | `string` | – | Image or host: "kasmweb/firefox:1.16" or "pve-01". |
| `state` (required) | `State` | – |  |
| `thumbnail` | `string` | – | Preview image URL, refreshed by the page as it likes. |
| `icon` | `IconName \| RailIconName` | `'monitor'` | Mark for the workspace when there is no preview. |
| `hue` | `number` | `220` |  |
| `started` | `number` | – | Epoch ms the session started; drives the live duration. |
| `progress` | `number` | – | 0–1 while starting. |
| `facts` | `string[]` | `[]` | Short facts: ["2 vCPU", "4 GB", "Frankfurt"]. |
| `onopen` | `() => void` | – | Opens the stream; shown as the preview's call to action. |
| `openLabel` | `string` | – |  |
| `actions` | `Snippet` | – | Buttons under the card, e.g. pause and delete. |
| `error` | `string` | – |  |
| `class` | `string` | `''` |  |
