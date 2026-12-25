# Inspector

The narrow right panel for the selected row: name and Status, a mono subtitle, small actions, then plain Sections.

- Width `inspector-width` (320px), separated by one `line` on its left.
- Contents: at most one Callout, then Sections (`Resources` with Progress, `Details` with KeyValue). No cards inside.
- This replaces detail cards and stat grids: the table stays the dominant element, the inspector answers “what about this one?”.
- In a page narrower than 760px it lies over the page instead of beside it.

Example: [`examples/Inspector.html`](../../examples/Inspector.html)
