<script lang="ts" module>
  // Shared by every tooltip: the warm-up delay is skipped while one is or was just open.
  let lastHiddenAt = 0;
  let openCount = 0;
</script>

<script lang="ts">
  import { topLayer } from '../platform/anchored.js';
  import { untrack, type Snippet } from 'svelte';
  import Kbd from './Kbd.svelte';

  interface Props {
    label?: string;
    shortcut?: string;
    side?: 'top' | 'bottom' | 'right';
    open?: boolean;
    block?: boolean;
    children?: Snippet;
  }

  let {
    label,
    shortcut,
    side = 'top',
    open: forcedOpen,
    block = false,
    children
  }: Props = $props();


  /** Out of the row it belongs to, so `:last-child` and `gap` rules there do not see it. */
  function portal(node: HTMLElement): { destroy: () => void } {
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  }

  let wrapper = $state<HTMLSpanElement | null>(null);
  let hovering = $state(false);
  let coords = $state<{ x: number; y: number }>({ x: 0, y: 0 });
  let delayTimer: ReturnType<typeof setTimeout> | null = null;

  const isVisible = $derived((forcedOpen ?? hovering) && Boolean(label || shortcut));

  // Kept inside the window: it slides sideways near an edge, and a top one flips below its
  // control when there is no room above. While it shows, it follows the control.
  let popEl = $state<HTMLSpanElement | null>(null);
  let flipped = $state(false);

  function place(): void {
    if (!wrapper) return;
    const a = (wrapper.firstElementChild ?? wrapper).getBoundingClientRect();
    const w = popEl?.offsetWidth ?? 0;
    const h = popEl?.offsetHeight ?? 0;
    const half = w / 2;
    let x: number;
    let y: number;
    let below = false;
    if (side === 'right') {
      x = a.right + 8;
      y = a.top + a.height / 2;
    } else {
      below = side === 'top' && a.top - 8 - h < 4;
      const middle = a.left + a.width / 2;
      x = Math.max(8 + half, Math.min(window.innerWidth - 8 - half, middle));
      y = side === 'bottom' || below ? a.bottom + 8 : a.top - 8;
      popEl?.style.setProperty('--tip-shift', `${Math.max(-half + 10, Math.min(half - 10, middle - x))}px`);
    }
    if (x !== coords.x || y !== coords.y) coords = { x, y };
    if (below !== flipped) flipped = below;
  }

  $effect(() => {
    if (!isVisible || !popEl) return;
    let frame = 0;
    const follow = (): void => {
      place();
      frame = requestAnimationFrame(follow);
    };
    untrack(follow);
    return () => cancelAnimationFrame(frame);
  });

  function showWithDelay(): void {
    if (delayTimer) clearTimeout(delayTimer);
    place();
    // Once one tooltip was shown, the next ones open at once while the pointer scans
    // across a toolbar or the rail; after a pause the delay is back.
    const warm = Date.now() - lastHiddenAt < 600 || openCount > 0;
    delayTimer = setTimeout(() => {
      place();
      hovering = true;
      openCount += 1;
    }, warm ? 0 : 400);
  }

  function hideImmediately(): void {
    if (delayTimer) {
      clearTimeout(delayTimer);
      delayTimer = null;
    }
    if (hovering) {
      openCount = Math.max(0, openCount - 1);
      lastHiddenAt = Date.now();
    }
    hovering = false;
  }

  $effect(() => {
    return () => {
      if (delayTimer) clearTimeout(delayTimer);
    };
  });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<span
  bind:this={wrapper}
  class={['u-tooltip', block ? 'is-block' : ''].filter(Boolean).join(' ')}
  onmouseenter={showWithDelay}
  onmouseleave={hideImmediately}
  onfocusin={showWithDelay}
  onfocusout={hideImmediately}
>
  {#if children}
    {@render children()}
  {/if}
</span>

{#if isVisible}
  <span
    use:portal
    role="tooltip"
    bind:this={popEl}
    use:topLayer
    class={['u-tooltip-pop', `is-${flipped ? 'bottom' : side}`].join(' ')}
    style:left="{coords.x}px"
    style:top="{coords.y}px"
  >
    {#if label}<span>{label}</span>{/if}
    {#if shortcut}<Kbd combo={shortcut} />{/if}
  </span>
{/if}
