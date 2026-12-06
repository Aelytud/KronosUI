# Tooltip

A short label in `inverse` beside a control, after 400 ms of hover or at once on keyboard focus. It is rendered at the top of the page, so menus, panels and scroll areas never clip it, and it closes on scroll, key press or click.

- Names the action, shows the shortcut, or shows the machine value behind a name (`mgmt-02` → `10.10.20.12`). Max one line.
- **Shortcuts live here.** Buttons, nav items, rail items and menu items show their key only in the tooltip (`Refresh  R`), never inline. The command menu and the picker footers are the only places keys are listed in the open, because there they are the instructions.
- Buttons build their own tooltip from `label` (icon-only) and `shortcut`. Wrapping a Button in `Tooltip` just sets its text; it never makes a second one.
- Fades in with a 3px nudge (120 ms); disappears at once.

Example: [`examples/Tooltip.html`](../../examples/Tooltip.html)
