<script lang="ts">
  import { untrack } from 'svelte';
  import type { TabItem } from '../platform/types.js';
  import Count from './Count.svelte';

  interface Props {
    items: TabItem[];
    value?: string;
    onchange?: (value: string) => void;
  }

  let { items, value = $bindable(), onchange }: Props = $props();
  let container = $state<HTMLDivElement | null>(null);
  let ink = $state<{ x: number; w: number; ready: boolean; moved: boolean }>({
    x: 0,
    w: 0,
    ready: false,
    moved: false
  });

  const activeValue = $derived(value ?? items[0]?.value ?? '');

  function selectTab(next: string, focus = false): void {
    value = next;
    onchange?.(next);
    if (focus) {
      container?.querySelector<HTMLButtonElement>(`[data-tab="${CSS.escape(next)}"]`)?.focus();
    }
  }

  function handleKeydown(event: KeyboardEvent): void {
    const idx = items.findIndex((i) => i.value === activeValue);
    if (idx < 0) return;
    let next: TabItem | undefined;
    if (event.key === 'ArrowRight') next = items[(idx + 1) % items.length];
    else if (event.key === 'ArrowLeft') next = items[(idx - 1 + items.length) % items.length];
    else if (event.key === 'Home') next = items[0];
    else if (event.key === 'End') next = items[items.length - 1];
    if (!next) return;
    event.preventDefault();
    selectTab(next.value, true);
  }

  let wide = $state(false);

  function measure(): void {
    if (!container) return;
    wide = container.scrollWidth > container.clientWidth + 1;
    const btn = container.querySelector<HTMLButtonElement>(`[data-tab="${CSS.escape(activeValue)}"]`);
    if (!btn) return;
    const x = btn.offsetLeft;
    const w = btn.offsetWidth;
    const prev = untrack(() => ink);
    // A row that does not fit scrolls: keep the chosen one, and a bit of the next, in view.
    if (wide) {
      const left = Math.max(0, x - 24);
      const right = x + w + 24 - container.clientWidth;
      if (container.scrollLeft > left) container.scrollLeft = left;
      else if (container.scrollLeft < right) container.scrollLeft = right;
    }
    if (prev.ready && prev.x === x && prev.w === w) return;
    ink = { x, w, ready: true, moved: prev.ready };
  }

  $effect(() => {
    void activeValue;
    void items.length;
    untrack(() => measure());
  });

  $effect(() => {
    if (!container || typeof ResizeObserver === 'undefined') return;
    void items; // new or renamed tabs are observed again
    // The tabs themselves, too: they change width when the web font arrives or a count changes.
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    for (const tab of container.querySelectorAll('[data-tab]')) ro.observe(tab);
    return () => ro.disconnect();
  });
</script>

<div
  bind:this={container}
  class={['u-tabs', wide ? 'is-wide' : ''].filter(Boolean).join(' ')}
  role="tablist"
  tabindex="-1"
  onkeydown={handleKeydown}
>
  {#each items as item}
    {@const active = item.value === activeValue}
    <button
      type="button"
      data-tab={item.value}
      role="tab"
      aria-selected={active}
      tabindex={active ? 0 : -1}
      class={['u-tab', active ? 'is-active' : '', active && !ink.ready ? 'is-solo' : '']
        .filter(Boolean)
        .join(' ')}
      onclick={() => selectTab(item.value)}
    >
      <span>{item.label}</span>
      {#if item.count !== undefined}
        <Count>{item.count}</Count>
      {/if}
    </button>
  {/each}
  {#if ink.ready}
    <span
      class={['u-tab-ink', ink.moved ? '' : 'is-first'].filter(Boolean).join(' ')}
      style:width="{ink.w}px"
      style:transform="translateX({ink.x}px)"
      aria-hidden="true"
    ></span>
  {/if}
</div>
