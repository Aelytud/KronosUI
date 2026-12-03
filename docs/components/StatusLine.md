# StatusLine

The Kronos signature: a 24px tmux-style line at the bottom of every app, mono 12px on `bg-000`.

- Left: the session segment in `accent` (the app or lab name, e.g. `unyct`), then the app's numbered views (`1:hosts`, active in `ink`).
- Right: what is wrong right now (in its tone), the host and its vitals, the time.
- It is the only place where `accent` is a fill. It replaces toasts for persistent state and decorative headers.
- Every Kronos app has one, including docs and login if they show live data.

Example: [`examples/StatusLine.html`](../../examples/StatusLine.html)
