# LoadingBar

A 2px bar for work that is in progress.

- Without `value` it is indeterminate: a segment glides across in 1.3 s. Use it for refreshes of something already on screen (a Panel with `loading` puts one on its top edge after 150 ms).
- With `value` (0–100) it shows real progress and moves in 180 ms steps: restores, uploads, migrations. Put the step and percentage above it in the Progress style (`Disk 2 of 3 · 61 %`).
- Never a spinner, never a full-screen overlay. Buttons show progress with their label (“Deploying…”).

Example: [`examples/LoadingBar.html`](../../examples/LoadingBar.html)
