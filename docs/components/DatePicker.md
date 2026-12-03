# DatePicker

A date field in ISO format (`2026-12-12`) with the weekday. The calendar opens attached to the field, like every other list: same border, no gap, the field's lower corners square off while it is open.

- The field is at least 278px wide so the calendar fills it exactly.
- Weeks start on Monday, weekdays are two letters, weekends in `ink-muted`.
- Today has a short accent underline; the selected day is an `inverse` square; `min`/`max` disable days outside the range.
- Footer: Today link and keyboard hint.
- DateRangePicker stays a floating popover, because it opens from a button in a toolbar, not from a field.

Example: [`examples/DatePicker.html`](../../examples/DatePicker.html)
