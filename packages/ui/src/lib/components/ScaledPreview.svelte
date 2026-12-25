<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * A real card, drawn at the size it has on a DashboardGrid and scaled down to fit into a box.
   * Inert: it shows live data but cannot be clicked. Never wider than
   * the box around it, whatever `maxWidth` says.
   */
  interface Props {
    /** Size in grid columns and rows. */
    w: number;
    h: number;
    maxWidth: number;
    maxHeight: number;
    /** Width of one column, height of one row and the gap, in px. */
    colWidth?: number;
    rowHeight?: number;
    gap?: number;
    children: Snippet;
  }
  let { w, h, maxWidth, maxHeight, colWidth = 76, rowHeight = 56, gap = 16, children }: Props = $props();

  let room = $state(Infinity);
  /** Width inside the parent, without its padding. */
  function measured(node: HTMLElement): { destroy: () => void } {
    const box = node.parentElement;
    if (!box || typeof ResizeObserver === 'undefined') return { destroy: () => {} };
    const sizes = new ResizeObserver(([e]) => (room = e?.contentRect.width || Infinity));
    sizes.observe(box);
    return { destroy: () => sizes.disconnect() };
  }

  const width = $derived(w * colWidth + (w - 1) * gap);
  const height = $derived(h * rowHeight + (h - 1) * gap);
  const scale = $derived(Math.min(1, Math.min(maxWidth, room) / width, maxHeight / height));
</script>

<div use:measured class="u-scaled" style:width="{width * scale}px" style:height="{height * scale}px" aria-hidden="true">
  <div class="u-scaled-in" inert style:width="{width}px" style:height="{height}px" style:transform="scale({scale})">
    {@render children()}
  </div>
</div>
