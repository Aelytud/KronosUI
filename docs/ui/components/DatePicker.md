# DatePicker

A date field in ISO format (`2026-12-12`). The calendar opens below the field, like every other list.

- The field is as wide as its column; the calendar is at least 278px wide.
- Weeks start on Monday, weekdays are two letters, weekends in `ink-muted`.
- Today has a short accent underline; the selected day is an `inverse` square; `min`/`max` disable days outside the range.
- DateRangePicker stays a floating popover, because it opens from a button in a toolbar, not from a field.

Example: [`examples/DatePicker.html`](../../examples/DatePicker.html)
