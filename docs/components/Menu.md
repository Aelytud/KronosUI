# Menu

A list on `bg-100`: optional heading, items, separator, destructive last. Item text 14px like the fields.

- Items: `{label, hint, shortcut, danger, disabled, checked}`; `{heading}`; `{separator: true}`.
- No icons in menu items. An item's `shortcut` works while the menu is open and is shown in a tooltip on hover.
- `Dropdown` adds trigger, outside click and Esc. The list always extends out of its trigger like the Select (button or field alike). If it is wider than the trigger, its free top corner rounds off. Only a right-click context menu floats.
- Radius `radius-md` like every control; items use `radius-sm` inside the 4px padding.

Example: [`examples/Menu.html`](../../examples/Menu.html)
