# Topology

A network diagram, not a card grid: zones, devices and the links between them, drawn on a dotted canvas.

- **Zones** (`zones: [{ x, y, w, h, label }]`) group devices by network or role (“Compute · VLAN 20”): dashed outline, `radius-lg`, label top-left.
- **Nodes** (`Node`) are 152 × 52: a device glyph tile (`cloud`, `firewall`, `switch`, `server`, `nas`, `cluster`, `gpu`, all custom SVG), the name and the address. Healthy nodes show no status at all; `warning`/`danger` add a glyph badge on the tile and tint the border; idle nodes have a muted glyph.
- **Links** (`links: [{ from, to, points, speed, state, label, ports, rate }]`) route orthogonally with 8px corners. Thickness is the speed (`10g` 2.5px, `1g` 1px, `virtual` dotted), colour the state (`active` with a slow flow, `idle` quiet, `degraded` in `warning`). The label sits above horizontal and beside vertical runs.
- **Hover a node:** after 350 ms a card shows kind, status, CPU/RAM bars (warning ≥ 75 %, danger ≥ 90 %) and a fact line; everything not connected to it fades, its links light up and show the node's port names (`sfp3`, `ens1f0`).
- **Hover a link:** both port names appear and a tooltip gives `from port → to port`, speed and current rate.
- Zoom controls bottom left, a legend of line styles bottom right. Two text styles inside a node, one colour (the status).

Example: [`examples/Topology.html`](../../examples/Topology.html)
