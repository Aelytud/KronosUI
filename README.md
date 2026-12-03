![Kronos](docs/images/cover.png)

# Kronos

A universal UI base for infrastructure tools: consoles, dashboards, docs and logins. Quiet, exact and built to be used every day. It should feel like a well-kept terminal, not a SaaS template: warm greys, text instead of decoration, tables instead of card grids, and a tmux-style status line at the bottom of every app.

Named after the Titan of the golden age, long merged in tradition with Chronos, time itself. Time is what these tools show: uptime, logs, timelines, what changed and when.

![Monitoring dashboard](docs/images/monitoring.png)

## What's inside

| Path | Content |
| --- | --- |
| `docs/guidelines.md` | The design concept: principles, themes, colour, type, motion, data visualisation, keyboard, ASCII art, copy |
| `docs/components/` | One page per component and example screen |
| `tokens/tokens.json` | Design tokens: six themes, spacing, radius, size, type |
| `tokens/tokens.css` | The tokens as CSS variables, generated from `tokens.json` |
| `src/kronos.js` | The React components, exported on `window.Kronos` |
| `src/kronos.css` | Styles for every component and the `u-*` layout helpers |
| `src/kronos.d.ts` | Types and props of every component |
| `examples/` | Live examples of every component and eleven full screens, `index.html` is the gallery |
| `tools/build.py` | Builds `tokens.css` and the gallery |

## Quick start

Kronos runs on React 18 as plain scripts, no build step needed.

```html
<html lang="en" data-theme="graphite">
<head>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans+Condensed:wght@500&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
  <link rel="stylesheet" href="kronos/tokens/tokens.css">
  <link rel="stylesheet" href="kronos/src/kronos.css">
  <script src="https://unpkg.com/react@18.3.1/umd/react.production.min.js"></script>
  <script src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js"></script>
  <script src="kronos/src/kronos.js"></script>
</head>
<body>
  <div id="root"></div>
  <script>
    var K = window.Kronos, h = React.createElement;
    ReactDOM.createRoot(document.getElementById('root')).render(
      h(K.Button, { variant: 'primary', shortcut: 'mod+enter' }, 'Deploy gitlab'));
  </script>
</body>
</html>
```

- **Themes:** `data-theme` on `<html>` takes `graphite` (default), `ink`, `coal`, `paper`, `ash` or `frost`.
- **Components:** everything is on `window.Kronos`. `src/kronos.d.ts` lists the props, `docs/components/` explains when to use what.
- **Shortcuts:** pass combos like `mod+k` to the component that owns the action; `Kronos.useHotkey(combo, fn)` for anything else.
- **Other stacks** (Nuxt, Go templates, plain HTML): use the CSS variables and the `u-*` classes; the markup of the examples is the reference. See [Integration](docs/guidelines.md#integration).

## Examples

```sh
python3 -m http.server -d . 8080
# open http://localhost:8080/examples/
```

The gallery shows every component and screen in the theme picked at the top. Each example also opens on its own, with `?theme=paper` and so on. ExampleHosts is the reference screen, ExampleMonitoring the reference dashboard.

![Hosts](docs/images/hosts.png)

![Login](docs/images/login.png)

## Changing tokens

Edit `tokens/tokens.json`, then rebuild the CSS and the gallery:

```sh
python3 tools/build.py
```

Never hard-code a colour in an app or in `src/kronos.css`: everything comes from tokens, so a seventh theme is only a tokens change. New examples go into `examples/` with a `<meta name="kronos-card" content="group=…;height=…">` tag; `build.py` picks them up for the gallery.
