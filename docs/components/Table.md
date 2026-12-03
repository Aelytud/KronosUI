# Table

The default for any list of objects: unboxed, dividers drawn once, 36px rows, sticky header.

- Cells are 14px `ink`: the data is what people read, so no column is greyed out. Only the header row is `ink-muted`.
- First column is the name (`u-name`, 500). IDs and addresses `mono`. Numbers `num` (right-aligned, tabular) with units. Status last, as a Status.
- `sortable` columns show a two-way chevron; the sorted one goes `ink`. Numbers sort descending first. `sortValue` for formatted values.
- `selectable` adds a checkbox column and a bulk bar above the table (`2 selected · Start · Delete · Clear`); the header checkbox shows mixed state.
- `rowActions` adds one `more` button per row (full `ink`, solid dots) that appears on hover, focus and selection. No rows of inline buttons.
- A click selects the row and opens the Inspector. Empty: one sentence in the body.

Example: [`examples/Table.html`](../../examples/Table.html)
