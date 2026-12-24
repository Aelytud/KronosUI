# Steps

Progress through a real sequence, drawn as a row of 3px segments, the same language as the LoadingBar, with the label under each segment. No boxes, no numbers, no dots.

- **Done:** dimmed segment, label in `ink-muted` with a check after it.
- **Current:** full `ink` segment with a soft glow, label 500 `ink`. With `progress` (0–1) the segment fills as the step advances; with `running` a soft highlight travels along it.
- **Failed:** `failed` marks the current step: danger segment, an x after the label, `detail` in danger.
- **To do:** empty track, label `ink-muted`.
- Moving on animates: the next segment grows from the left (280ms), the finished one dims, its check pops in. Labels stay aligned with their segment, marks go after the text.
- `onSelect(index)` makes finished steps buttons to jump back to, with hover and focus ring.
- `hint` under the label keeps what was chosen (“4 cores · 16 GB”); `detail` explains the current step in one line.
- `vertical` for runbooks and restores: the segments stand on the left and grow with the text. Screen readers hear “done”, “current” or “failed” after each label.
- Only for real sequences (create VM, restore, migration).
- `tint` colours finished and current steps, for progress that belongs to one product. Danger keeps its own colour.

Example: [`examples/Steps.html`](../../examples/Steps.html)
