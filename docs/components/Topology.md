# Topology

A network diagram on a drawing-board canvas: devices as component cards, the links between them, and framed groups. Pan by dragging, zoom with the wheel or pinch, `F` or double-click fits.

```svelte
<script>
  import { Topology, TopologyNode, layoutTree, topoNodeHeight, TOPO_NODE } from '@aelytud/kronos-ui';
</script>
```

- **Canvas:** a minor/major grid in world space (16 px, every fifth line stronger) that pans and scales with the view; minor lines fade out below ~70 % zoom.
- **Layout:** `layoutTree(nodes, opts)` places a left-to-right tree. Runs of leaves under one parent (guests of a host) are packed into a framed grid (`packCols`, `packFrom`, `packGap`) with one drawn link to the frame; each leaf keeps a `ghost` link so hover paths still work. Pass `heights` for opened cards: the rest of the tree moves down and everything glides.
- **Nodes** (`TopologyNode`, 184 × 48): a ringed shell around an inner card with icon, name, a count (shown from 2), and the address, or the state as a coloured word when it is `warning`/`danger`. A chevron opens a details section in place: label, dotted leader, value; `meter` rows draw a small load bar on the leader. Clicking the card selects it, the chevron only folds.
- **Links** route orthogonally with rounded corners and end in a small arrow. Thickness is the speed (`10g`, `1g`, `virtual` dashed), colour the state (`active` with travelling packets, `idle` quiet, `degraded` in `warning`). Paths animate between layouts.
- **Hover** a node: its upstream path and direct children light up, the rest dims. Hover a link: a tip with ports, speed and rate.
- **Controls** bottom left: zoom, Fit, Legend, plus `extraControls` (e.g. Expand all). A minimap appears only when the graph does not fit.
- Status is a coloured word, never a dot or a pill.

| Topology prop | Notes |
| --- | --- |
| `width`, `height` | World size, usually from `layoutTree`. |
| `links` | `TopoLink[]`: `from`, `to`, `points`, `speed`, `state`, `flow` (0..1), `rate`, `ghost`. |
| `zones` | Group frames: `x`, `y`, `w`, `h`, `label`, `id` (lit/dimmed with hover paths). |
| `legend` | Rows for the Legend popover. |
| `activeNodeId` | Selected node; the view keeps it in sight. |
| `fitKey` | Fit again when this changes (site, node count). |
| `minimap` | Allow the minimap (default `true`). |
| `extraControls` | Snippet after the built-in controls. |

`bind:this` exposes `focusNode(id, zoom?)` and `fit()`.
