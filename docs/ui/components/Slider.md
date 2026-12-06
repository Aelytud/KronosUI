# Slider

A value on a known scale: label and value above, a 4px track filled in `ink-muted`, a vertical 8×18 handle in `inverse`, marks below.

- The value and its unit are one run, 14px 500 `ink` (`4 cores`). A single change (click, arrow key) fades the new value in place (120 ms); while dragging or scrolling the value updates instantly, so it never flickers.
- Marks sit exactly under their value on the track, not spread evenly.
- Always show the value with its unit; pair with NumberInput where exact numbers matter.
- The handle is a bar, not a circle, to match the square system.

`Kronos.Ticker({ value })` is the fading value on its own, for KPIs and counters that change in place.

Example: [`examples/Slider.html`](../../examples/Slider.html)
