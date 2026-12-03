# LogView

Live logs of a workload or host, readable at a glance.

- One line per entry in mono 13/20: time with milliseconds, level as a three-letter code (`INF`, `WRN` in `warning`, `ERR` in `danger`, `DBG` dimmed), source, message. Error lines get a faint red wash.
- Toolbar: filter field (matches are marked), All / Warnings / Errors, the visible count (“12 of 340”), Wrap and Follow switches.
- **Follow** keeps the newest line in view while new lines arrive; scrolling up pauses it until you return to the bottom.
- `role="log"` with polite live updates while following. Lines hover with the shared overlay.

Example: [`examples/LogView.html`](../../examples/LogView.html)
