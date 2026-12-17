<script lang="ts" module>
  // Shared by every tooltip: the warm-up delay is skipped while one is or was just open.
  let lastHiddenAt = 0;
  let openCount = 0;
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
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

  function portal(node: HTMLElement): { destroy: () => void } {
    if (typeof document !== 'undefined') {
      document.body.appendChild(node);
    }
    return {
      destroy() {
        node.remove();
      }
    };
  }

  let wrapper = $state<HTMLSpanElement | null>(null);
  let hovering = $state(false);
  let coords = $state<{ x: number; y: number }>({ x: 0, y: 0 });
  let delayTimer: ReturnType<typeof setTimeout> | null = null;

  const isVisible = $derived((forcedOpen ?? hovering) && Boolean(label || shortcut));

  // Keep the bubble inside the window: slide it sideways near an edge and
  // flip a top tooltip below its anchor when there is no room above.
  let popEl = $state<HTMLSpanElement | null>(null);
  let nudge = $state(0);
  let flipped = $state(false);
  $effect(() => {
    if (!isVisible || !popEl) {
      nudge = 0;
      flipped = false;
      return;
    }
    void coords;
    const r = popEl.getBoundingClientRect();
    const raw = r.left - nudge;
    const right = raw + r.width;
    const vw = window.innerWidth;
    nudge = raw < 8 ? 8 - raw : right > vw - 8 ? vw - 8 - right : 0;
    if (side === 'top' && !flipped && r.top < 4 && wrapper) {
      const a = wrapper.getBoundingClientRect();
      coords = { x: a.left + a.width / 2, y: a.bottom + 8 };
      flipped = true;
    }
  });

  function updateCoords(): void {
    if (!wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    if (side === 'right') {
      coords = { x: rect.right + 8, y: rect.top + rect.height / 2 };
    } else if (side === 'bottom') {
      coords = { x: rect.left + rect.width / 2, y: rect.bottom + 8 };
    } else {
      coords = { x: rect.left + rect.width / 2, y: rect.top - 8 };
    }
  }

  function showWithDelay(): void {
    if (delayTimer) clearTimeout(delayTimer);
    updateCoords();
    // Once one tooltip was shown, the next ones open at once while the pointer scans
    // across a toolbar or the rail; after a pause the delay is back.
    const warm = Date.now() - lastHiddenAt < 600 || openCount > 0;
    delayTimer = setTimeout(() => {
      updateCoords();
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
    if (forcedOpen) updateCoords();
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
    class={['u-tooltip-pop', `is-${flipped ? 'bottom' : side}`].join(' ')}
    style:left="{coords.x + nudge}px"
    style:top="{coords.y}px"
  >
    {#if label}<span>{label}</span>{/if}
    {#if shortcut}<Kbd combo={shortcut} />{/if}
  </span>
{/if}
