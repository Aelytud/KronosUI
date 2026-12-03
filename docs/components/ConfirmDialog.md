# ConfirmDialog

The guard in front of destructive actions.

- Title as a question with the object (“Delete gitlab?”), one sentence on what is lost and what is kept.
- `confirmText` asks the user to type the name; the danger button stays disabled until it matches exactly, then Enter or Ctrl/⌘+Enter confirms.
- Cancel is a ghost button on the left of the action, Esc and the scrim close it. Use `tone: 'neutral'` with a primary button for heavy but non-destructive actions (migrations).

Example: [`examples/ConfirmDialog.html`](../../examples/ConfirmDialog.html)
