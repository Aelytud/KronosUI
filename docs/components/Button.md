# Button

Flat actions in four variants; the white `primary` is the one thing the view is for and appears at most once.

| Variant | Use |
| --- | --- |
| `primary` | Deploy, Sign in, Save changes. `inverse` fill. Rightmost. |
| `secondary` (default) | Every other labelled action. Transparent with `control-border`. |
| `ghost` | Cancel, Discard, toolbar filters, icon-only row actions. |
| `danger` | Destructive. Red label, border turns red on hover. Always behind a Dialog. |

- Label = verb + object: “Deploy gitlab”, “Restart”, “Delete VM”. Never “Submit”, “OK”, “Click here”.
- Icons only where they name the action faster than the word (Shell, Refresh, More). No icon on primary.
- `shortcut` registers the key and shows it in the button's tooltip, never inside the button. Put a shortcut wherever the action has one.
- `loading` disables and you change the label to the progressive form: “Deploying…”. No spinners.
- Icon-only needs `label` (becomes `aria-label` and the tooltip; no native `title`, so there is never a second browser tooltip). Sizes: 32px default, 28px `sm` in rows and toolbars.
- A Button used as a Dropdown trigger attaches to its list like a field: lower corners square, one outline around both, chevron turns over.
- Choices like 1h / 24h / 7d are a Segmented, not a button group. `.u-btn-group` is only for joined tools like zoom − / +.

Example: [`examples/Button.html`](../../examples/Button.html)
