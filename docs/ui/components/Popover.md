# Popover

A small panel at a button: a few fields or details that need no dialog.

It lies in the browser's top layer, like every menu, picker, tooltip and dialog of the kit. No card with `overflow: hidden`, no sticky header and no `z-index` can cut it off or cover it.

## Own popups

Take `Dropdown`, `Popover`, `ContextMenu`, `Select` or `Combobox` first. If none fits, use the action the kit uses itself:

```svelte
<script>
  import { anchored } from '@aelytud/kronos-ui';
</script>

<div>
  <button onclick={() => (open = !open)}>Open</button>
  {#if open}<div class="u-pop" use:anchored={{ align: 'end', onclose: () => (open = false) }}>…</div>{/if}
</div>
```

| Option | Default | Notes |
| --- | --- | --- |
| `onclose` | – | Called on Escape (`'escape'`) and on a press or focus elsewhere (`'outside'`). |
| `align` | `'start'` | Edge of the control it lines up with. |
| `anchor` | parent element | What it is placed at. |
| `root` | parent element | Presses in here count as inside. |
| `gap` | `6` |  |
| `place` | `'auto'` | Below the control, above it where there is more room. `joined-up` and `joined-down` form one surface with the control. |

- It stays inside the window, gets a scrollbar when it is too tall, and follows its control. It hides while the control is scrolled out of its frame.
- Escape closes only the topmost layer: first the select in the popover, then the popover, then the dialog. The focus goes back to the control.
- `topLayer` does the same without placing the node.
- `kronos-lint` reports menus placed by hand (`no-hand-made-popup`).
