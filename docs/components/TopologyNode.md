# TopologyNode

A node on the Topology map, built like a component card: a ringed shell around an inner card with icon, name, address and a count, and a chevron that opens a details section in place (label, dotted leader, value). Clicking the card selects it; the chevron only folds.

```svelte
<script>
  import { TopologyNode } from '@aelytud/kronos-ui';
</script>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `x` (required) | `number` | – |  |
| `y` (required) | `number` | – |  |
| `id` | `string` | – |  |
| `name` (required) | `string` | – |  |
| `kind` | `TopoNodeKind` | `'server'` |  |
| `kindLabel` | `string` | – |  |
| `addr` | `string` | – |  |
| `status` | `{ tone?: Tone; label: string }` | – | State in its tone colour, shown in the header and in the details. |
| `count` | `number` | – | Count next to the name (guests, clients, ports in use). |
| `details` | `TopoDetail[]` | `[]` | Rows shown when expanded. |
| `expanded` | `boolean` | `false` |  |
| `ontoggle` | `() => void` | – |  |
| `selected` | `boolean` | `false` |  |
| `dim` | `boolean` | `false` |  |
| `onclick` | `() => void` | – |  |
