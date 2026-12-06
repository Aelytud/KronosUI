# AsciiField

A generative ASCII texture for the background of calm surfaces. It is never a font, a logo or an icon.

- **Patterns:** `contours` (topographic lines), `dither` (ordered-dither tone ramp, `from: 'right' | 'left' | 'top' | 'bottom'`), `flow` (strokes along a vector field), `waves` (stacked swells), `grain` (sparse specks).
- Put it as the first child of a `position: relative` container; it fills it, behind the content. `fade: 'left' | 'right' | 'edges' | 'bottom'` masks it away from where text sits.
- `lens` shows a denser version of the field in a soft 160px circle around the pointer (mouse only).
- `animate` lets it drift very slowly (one frame every 120 ms); it stops with reduced motion and in background tabs. `seed`, `scale`, `opacity` tune it.
- 8.5 % of `ink` on dark themes, 11 % on light ones. `aria-hidden`, not selectable.
- Use on login, covers, 404 and maintenance pages, empty and error states, and charts without data. Never behind tables, forms or anything people work in.

Example: [`examples/AsciiField.html`](../../examples/AsciiField.html)
