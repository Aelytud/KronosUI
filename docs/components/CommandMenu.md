# CommandMenu

⌘ K in every app: one input, grouped results (Go to, the selected object, Actions), shortcuts on the right, key hints in the footer.

- Groups: navigation first, then actions on the current selection, then global actions.
- Each item names its target (`hint`: VM 1002) when the label alone is ambiguous.
- Also bind `/` to the page filter, `G` + letter to navigation, `C` to create, `J`/`K` to move through table rows.

- `overlay` makes it the app-wide palette: `mod+k` (or `hotkey`) toggles it from anywhere, it opens over a dimmed backdrop, `↑ ↓` move, `Enter` runs, `Esc` closes. Any element can open it with `window.dispatchEvent(new Event('unyct:command'))`.
- Item `shortcut`s are real hotkeys while it is open; `onRun` per item or for the whole menu.

Example: [`examples/CommandMenu.html`](../../examples/CommandMenu.html)
