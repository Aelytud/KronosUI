# PageHeader

Breadcrumbs, the object's name as title, a `meta` strip of real numbers, actions on the right and optional tabs.

- `meta` replaces stat cards: `[{value: '14', label: 'guests'}, {value: '2', label: 'unhealthy', tone: 'warning'}]`. Each item is one run of text, 14px `ink` (`14 guests`); a `tone` colours the whole item. 3–5 items, only numbers someone acts on.
- `description` only where there are no numbers (settings, docs).
- Actions: secondary first, the primary last with its shortcut.

Example: [`examples/PageHeader.html`](../../examples/PageHeader.html)
