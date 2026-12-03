# ErrorState

What a view shows when its data could not be loaded.

- Title as a danger Status (“Could not load workloads”), one sentence on the likely cause in plain words, then the failing request in mono (`GET …/apis/apps/v1 · 504`).
- `onRetry` adds “Try again”; `details` adds a “Details” toggle that opens the raw error in a code block.
- `role="alert"`. Keep the page frame (header, sidebar) around it — only the part that failed is replaced.
- `backdrop` adds a faint AsciiField (grain) behind it, fading out before the text.

Example: [`examples/ErrorState.html`](../../examples/ErrorState.html)
