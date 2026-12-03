# Status

State as a 14px line glyph in the tone colour plus the word in `ink`; codes as coloured mono text. Plus `Num`, `Count` and `Kbd` for the small text around it.

| Tone | Glyph | Words | Codes (`mono`) |
| --- | --- | --- | --- |
| `success` | circle + check | Running, Up, Healthy, Synced | 2xx |
| `warning` | triangle + ! | Degraded, Pending, Slow, Drift | 4xx |
| `danger` | circle + × | Failed, Down, Unreachable | 5xx |
| `info` | two arrows | Syncing, Updating | – |
| none | circle + stop | Stopped, Unknown (word in `ink-muted`) | versions |

- The glyph carries the colour, the word stays readable in `ink`: shape and word both say the state, colour reinforces it.
- `quiet` for dense places (tree meta): 12px, regular, `ink-muted` word.
- Show a status only where the value can change. A fixed label is plain text.
- `Num`: tabular figure, unit in `ink-subtle` after a non-breaking space. `Count`: number after a nav or tab label. `Kbd`: mono text (`⌘K`), never a key-cap box.

- `Kbd` takes a `combo` (`mod+k`, `g h`, `mod+enter`) and draws it with SVG key glyphs: ⌘ on macOS, `Ctrl+K` elsewhere. Same size as the surrounding text, `ink-muted`.

Example: [`examples/Status.html`](../../examples/Status.html)
