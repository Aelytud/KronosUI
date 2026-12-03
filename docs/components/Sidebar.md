# Sidebar

Text-only navigation on the window ground: wordmark switcher, `NavGroup`s with sentence-case titles, user at the bottom.

- No icons. Items are 30px, `ink-muted`; hover and active `bg-200`, active also `ink` 500.
- `NavGroup` title: 13px 500 `ink-muted`, sentence case, no tracking. The first group has no title.
- `count` at the right edge in the label's own style; `shortcut` shows in a tooltip on hover (`G H`).
- Width `sidebar-width` (232px). One level only.
- Next to the IconRail it is the secondary navigation of one app; `className: 'is-secondary'` keeps it on the window ground.

Example: [`examples/Sidebar.html`](../../examples/Sidebar.html)
