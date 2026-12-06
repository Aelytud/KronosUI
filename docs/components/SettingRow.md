# SettingRow

One setting that applies at once: title and what it does on the left, the control on the right, a hairline between rows. The Cloudflare settings pattern.

- The control is a Switch (with `hideLabel`, the title already names it), Segmented, Select or a single Button for an action such as Purge.
- The description says what changes and what it costs ("slows down real users"), not what the control is.
- Settings saved with a button are a form, not SettingRows.
- Group rows under a `Section`; keep the list at most ~920px wide so the eye does not travel.

Example: `src/routes/(app)/edge/settings/+page.svelte`
