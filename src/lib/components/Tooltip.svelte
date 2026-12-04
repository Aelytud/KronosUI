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

  let wrapper = $state<HTMLSpanElement | null>(null);
  let hovering = $state(false);
  let coords = $state<{ x: number; y: number }>({ x: 0, y: 0 });
  let delayTimer: ReturnType<typeof setTimeout> | null = null;

  const isVisible = $derived((forcedOpen ?? hovering) && Boolean(label || shortcut));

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
    delayTimer = setTimeout(() => {
      updateCoords();
      hovering = true;
    }, 400);
  }

  function hideImmediately(): void {
    if (delayTimer) {
      clearTimeout(delayTimer);
      delayTimer = null;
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
    role="tooltip"
    class={['u-tooltip-pop', `is-${side}`].join(' ')}
    style:left="{coords.x}px"
    style:top="{coords.y}px"
  >
    {#if label}<span>{label}</span>{/if}
    {#if shortcut}<Kbd combo={shortcut} />{/if}
  </span>
{/if}
