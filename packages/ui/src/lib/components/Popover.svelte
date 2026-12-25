<script lang="ts">
  import { anchored, focusTrigger } from '../platform/anchored.js';
  import type { Snippet } from 'svelte';
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { scale } from 'svelte/transition';
  import { reducedMotion } from '../platform/motion.js';

  /**
   * Free-form floating panel under a trigger: filters, quick settings, pickers.
   * Closes on Escape and outside click; focus returns to the trigger.
   */
  interface Props {
    open?: boolean;
    align?: 'start' | 'end';
    /** Accessible name of the panel. */
    label?: string;
    width?: string;
    trigger: Snippet<[{ open: boolean; toggle: () => void; id: string }]>;
    children: Snippet<[{ close: () => void }]>;
    class?: string;
  }

  let { open = $bindable(false), align = 'start', label, width, trigger, children, class: className = '' }: Props = $props();

  const uid = $props.id();
  const panelId = `${uid}-pop`;
  let rootEl = $state<HTMLDivElement | null>(null);
  const dur = (ms: number) => (reducedMotion() ? 0 : ms);

  function toggle(): void {
    open = !open;
  }
  function close(): void {
    open = false;
    focusTrigger(rootEl);
  }
</script>

<div
  bind:this={rootEl}
  class={['u-dropdown is-attached', align === 'end' ? 'is-end' : '', open ? 'is-open' : '', className].filter(Boolean).join(' ')}
>
  {@render trigger({ open, toggle, id: panelId })}
  {#if open}
    <div
      id={panelId}
      use:anchored={{ align, onclose: () => (open = false) }}
      class="u-pop u-popover"
      role="dialog"
      aria-label={label}
      style:width
      in:scale={{ start: 0.96, opacity: 0, duration: dur(150), easing: cubicOut }}
      out:scale={{ start: 0.96, opacity: 0, duration: dur(100), easing: cubicIn }}
    >
      {@render children({ close })}
    </div>
  {/if}
</div>
