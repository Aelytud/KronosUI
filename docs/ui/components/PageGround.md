# PageGround

A page with a quiet ASCII drawing behind it. Goes around `PageLayout` or a flow, inside `KronosShell`.

```svelte
<PageGround variant="contours" calm>
  <div class="u-main-col">...</div>
</PageGround>
```

- `variant`: one of `ASCII_STYLES`. `calm` fades the middle out, for a form in one column.
- Dialogs stay outside, after the closing tag.

Where a page has one:

| Page | Background |
|---|---|
| Start page of an app | Yes, the app's own |
| Page of one thing (a server, a title) | Yes, the same for all of them |
| Creating or adding something | Yes, `contours` with `calm` in every app |
| Lists, settings, access, tokens, nodes, logs | No |
