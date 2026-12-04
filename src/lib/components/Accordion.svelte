<script lang="ts">
  import type { AccordionItem } from '../platform/types.js';
  import Icon from './Icon.svelte';

  interface Props {
    items: AccordionItem[];
    multiple?: boolean;
  }

  let { items, multiple = true }: Props = $props();

  let toggled = $state<Record<string, boolean>>({});

  function itemKey(item: AccordionItem, idx: number): string {
    return item.id ?? `${idx}-${item.title}`;
  }

  function isOpen(item: AccordionItem, idx: number): boolean {
    const k = itemKey(item, idx);
    if (k in toggled) return Boolean(toggled[k]);
    return Boolean(item.open);
  }

  function toggle(item: AccordionItem, idx: number): void {
    const k = itemKey(item, idx);
    const next = !isOpen(item, idx);
    if (!multiple && next) {
      const reset: Record<string, boolean> = {};
      items.forEach((it, i) => {
        reset[itemKey(it, i)] = false;
      });
      reset[k] = true;
      toggled = reset;
    } else {
      toggled = { ...toggled, [k]: next };
    }
  }
</script>

<div class="u-accordion">
  {#each items as item, idx (itemKey(item, idx))}
    {@const open = isOpen(item, idx)}
    <div class={['u-acc-item', open ? 'is-open' : ''].filter(Boolean).join(' ')}>
      <button
        type="button"
        class="u-acc-sum"
        aria-expanded={open}
        onclick={() => toggle(item, idx)}
      >
        <span class="u-acc-title">{item.title}</span>
        {#if item.meta}
          <span class="u-acc-meta">{item.meta}</span>
        {/if}
        <Icon name="chevron-down" class="u-acc-chev" />
      </button>
      <div class="u-acc-panel">
        <div class="u-acc-inner">
          <div class="u-acc-body">
            {#if item.render}
              {@render item.render()}
            {:else if item.content}
              {item.content}
            {/if}
          </div>
        </div>
      </div>
    </div>
  {/each}
</div>
