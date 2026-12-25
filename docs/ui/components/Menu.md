# Menu

A list on `bg-100`: optional heading, items, separator, destructive last. Item text 14px like the fields.

- Items: `{label, hint, shortcut, danger, disabled, checked}`; `{heading}`; `{separator: true}`.
- No icons in menu items. An item's `shortcut` works while the menu is open and is shown in a tooltip on hover.
- `Dropdown` adds the trigger, a press outside and Esc. It opens 6px below its trigger, or above it where there is more room, and is never cut off by a card around it ([Popover](Popover.md)).
- Radius `radius-md` like every control; items use `radius-sm` inside the 4px padding.

Example: [`examples/Menu.html`](../../examples/Menu.html)
