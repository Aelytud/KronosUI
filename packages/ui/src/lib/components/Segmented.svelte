<script lang="ts">
  import { untrack } from 'svelte';
  interface SegmentedItem {
    value: string;
    label: string;
  }

  interface Props {
    items: SegmentedItem[];
    value?: string;
    block?: boolean;
    onchange?: (value: string) => void;
  }

  let { items, value = $bindable(), block = false, onchange }: Props = $props();

  let container = $state<HTMLDivElement | null>(null);
  let thumb = $state<{ x: number; w: number; ready: boolean; moved: boolean }>({
    x: 0,
    w: 0,
    ready: false,
    moved: false
  });

  const activeValue = $derived(value ?? items[0]?.value ?? '');

  function selectItem(next: string, focus = false): void {
    value = next;
    onchange?.(next);
    if (focus) {
      container?.querySelector<HTMLButtonElement>(`[data-seg="${CSS.escape(next)}"]`)?.focus();
    }
  }

  function handleKeydown(event: KeyboardEvent): void {
    const idx = items.findIndex((i) => i.value === activeValue);
    if (idx < 0) return;
    let next: SegmentedItem | undefined;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = items[(idx + 1) % items.length];
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = items[(idx - 1 + items.length) % items.length];
    else if (event.key === 'Home') next = items[0];
    else if (event.key === 'End') next = items[items.length - 1];
    if (!next) return;
    event.preventDefault();
    selectItem(next.value, true);
  }

  let wide = $state(false);

  function measure(): void {
    if (!container) return;
    wide = container.scrollWidth > container.clientWidth + 1;
    const btn = container.querySelector<HTMLButtonElement>(`[data-seg="${CSS.escape(activeValue)}"]`);
    if (!btn) return;
    const x = btn.offsetLeft;
    const w = btn.offsetWidth;
    const prev = untrack(() => thumb);
    // A row that does not fit scrolls: keep the chosen one, and a bit of the next, in view.
    if (wide) {
      const left = Math.max(0, x - 24);
      const right = x + w + 24 - container.clientWidth;
      if (container.scrollLeft > left) container.scrollLeft = left;
      else if (container.scrollLeft < right) container.scrollLeft = right;
    }
    if (prev.ready && prev.x === x && prev.w === w) return;
    thumb = { x, w, ready: true, moved: prev.ready };
  }

  // Follow the selection, and re-measure when fonts or the layout change widths.
  $effect(() => {
    void activeValue;
    void items.length;
    untrack(() => measure());
  });

  $effect(() => {
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    void items;
    for (const el of container.querySelectorAll('button')) ro.observe(el);
    return () => ro.disconnect();
  });
</script>

<div
  bind:this={container}
  class={['u-seg', wide ? 'is-wide' : '', block ? 'is-block' : ''].filter(Boolean).join(' ')}
  role="radiogroup"
  tabindex="-1"
  onkeydown={handleKeydown}
>
  {#if thumb.ready}
    <span
      class={['u-seg-thumb', thumb.moved ? '' : 'is-first'].filter(Boolean).join(' ')}
      style:width="{thumb.w}px"
      style:transform="translateX({thumb.x}px)"
      aria-hidden="true"
    ></span>
  {/if}
  {#each items as item}
    {@const active = item.value === activeValue}
    <button
      type="button"
      data-seg={item.value}
      role="radio"
      aria-checked={active}
      tabindex={active ? 0 : -1}
      class={['u-seg-item', active ? 'is-on' : '', active && !thumb.ready ? 'is-solo' : '']
        .filter(Boolean)
        .join(' ')}
      onclick={() => selectItem(item.value)}
    >
      {item.label}
    </button>
  {/each}
</div>
