<script lang="ts">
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
  let thumbStyle = $state<{ x: number; w: number; ready: boolean }>({ x: 0, w: 0, ready: false });

  const activeValue = $derived(value ?? items[0]?.value ?? '');

  function selectItem(next: string): void {
    value = next;
    onchange?.(next);
  }

  function handleKeydown(event: KeyboardEvent): void {
    const idx = items.findIndex((i) => i.value === activeValue);
    if (idx < 0) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = items[(idx + 1) % items.length];
      if (next) selectItem(next.value);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = items[(idx - 1 + items.length) % items.length];
      if (prev) selectItem(prev.value);
    }
  }

  $effect(() => {
    const active = activeValue;
    if (!container) return;
    const btn = container.querySelector<HTMLButtonElement>(`[data-seg="${CSS.escape(active)}"]`);
    if (!btn) return;
    thumbStyle = {
      x: btn.offsetLeft,
      w: btn.offsetWidth,
      ready: true
    };
  });
</script>

<div
  bind:this={container}
  class={['u-seg', block ? 'is-block' : ''].filter(Boolean).join(' ')}
  role="radiogroup"
  tabindex="-1"
  onkeydown={handleKeydown}
>
  {#if thumbStyle.ready}
    <span
      class="u-seg-thumb"
      style:width="{thumbStyle.w}px"
      style:transform="translateX({thumbStyle.x}px)"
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
      class={['u-seg-item', active ? 'is-on' : ''].filter(Boolean).join(' ')}
      onclick={() => selectItem(item.value)}
    >
      {item.label}
    </button>
  {/each}
</div>
