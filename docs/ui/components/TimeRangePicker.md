# TimeRangePicker

The time control of a dashboard, built like Grafana's: one menu with the range presets and the auto-refresh interval, and a refresh button next to it.

- The trigger reads as one run: `24 h, every 30 s`. Options carry a `short` form for it.
- `onrefresh` adds the refresh button (`r`). While `refreshing`, the button is in its loading state; the data on the page stays and the Panel shows its LoadingBar.
- `refreshOptions={false}` hides the interval when a page has no auto refresh.
- One per page, in the PageHeader actions, last.

Example: `src/routes/(app)/+page.svelte`
