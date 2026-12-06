# Switch

On/off for settings that apply immediately, with the label and description on the left and the switch at the right edge.

- Use a Switch when the change takes effect at once (auto-sync, maintenance mode). Use a Checkbox in forms that are saved with a button.
- 30 × 18 track; off is `bg-200` with a `control-border`, on is `inverse` with the thumb sliding over in 120 ms. Pressing stretches the thumb slightly.
- `role="switch"`, Space/Enter toggle it, the label is clickable. `disabled` dims the whole row.

Example: [`examples/Switch.html`](../../examples/Switch.html)
