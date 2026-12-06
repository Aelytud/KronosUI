# Tree

Nested navigation and resources: 28px rows, 16px indent, 14px `ink` labels, no icons.

- Guides are drawn by `Tree` itself from the rows' `depth`: a line continues only while the branch has more children, ends in a rounded elbow at the last child, and never runs past a closed branch. No `lastChild` needed.
- Lines sit under the first letter of the parent and stop 4px before the child's label.
- `muted` rows are group headings (13px 500 `ink-muted`).
- `method` puts a Method before the label; `meta` takes a short value (VMID, latency) or a Status, in the row's own style.
- Active row `bg-200` + 500.

Example: [`examples/Tree.html`](../../examples/Tree.html)
