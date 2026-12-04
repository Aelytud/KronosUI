<script lang="ts">
  import type { TabItem } from '../platform/types.js';
  import Count from './Count.svelte';

  interface Props {
    items: TabItem[];
    value?: string;
    onchange?: (value: string) => void;
  }

  let { items, value = $bindable(), onchange }: Props = $props();
  let container = $state<HTMLDivElement | null>(null);
  let ink = $state<{ x: number; w: number; ready: boolean }>({ x: 0, w: 0, ready: false });

  const activeValue = $derived(value ?? items[0]?.value ?? '');

  function selectTab(next: string): void {
    value = next;
    onchange?.(next);
  }

  function handleKeydown(event: KeyboardEvent): void {
    const idx = items.findIndex((i) => i.value === activeValue);
    if (idx < 0) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = items[(idx + 1) % items.length];
      if (next) selectTab(next.value);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = items[(idx - 1 + items.length) % items.length];
      if (prev) selectTab(prev.value);
    }
  }

  $effect(() => {
    const active = activeValue;
    if (!container) return;
    const btn = container.querySelector<HTMLButtonElement>(`[data-tab="${CSS.escape(active)}"]`);
    if (!btn) return;
    ink = { x: btn.offsetLeft, w: btn.offsetWidth, ready: true };
  });
</script>

<div
  bind:this={container}
  class="u-tabs"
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
      class={['u-tab', active ? 'is-active' : ''].filter(Boolean).join(' ')}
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
      class="u-tab-ink"
      style:width="{ink.w}px"
      style:transform="translateX({ink.x}px)"
      aria-hidden="true"
    ></span>
  {/if}
</div>
