<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { MenuItem } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import Kbd from './Kbd.svelte';

  interface Props {
    items: MenuItem[];
    align?: 'start' | 'end';
    attached?: boolean;
    open?: boolean;
    onselect?: (item: MenuItem) => void;
    trigger: Snippet<[{ open: boolean; toggle: () => void }]>;
  }

  let {
    items,
    align = 'start',
    attached = true,
    open = $bindable(false),
    onselect,
    trigger
  }: Props = $props();

  let rootEl = $state<HTMLDivElement | null>(null);

  function toggle(): void {
    open = !open;
  }

  function pick(item: MenuItem): void {
    if (item.disabled) return;
    item.onSelect?.();
    onselect?.(item);
    open = false;
  }

  $effect(() => {
    if (!open || typeof document === 'undefined') return;
    const onOutside = (e: MouseEvent) => {
      if (rootEl && e.target instanceof Node && !rootEl.contains(e.target)) {
        open = false;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') open = false;
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  });
</script>

<div
  bind:this={rootEl}
  class={[
    'u-dropdown',
    attached ? 'is-attached' : '',
    align === 'end' ? 'is-end' : '',
    open ? 'is-open' : ''
  ]
    .filter(Boolean)
    .join(' ')}
>
  {@render trigger({ open, toggle })}

  {#if open}
    <div class="u-menu" role="menu">
      {#each items as item}
        {#if item.separator}
          <div class="u-menu-sep" role="separator"></div>
        {:else if item.heading}
          <div class="u-menu-heading">{item.heading}</div>
        {:else}
          <button
            type="button"
            role="menuitem"
            disabled={item.disabled}
            class={[
              'u-menu-item',
              item.danger ? 'is-danger' : '',
              item.active ? 'is-active' : ''
            ]
              .filter(Boolean)
              .join(' ')}
            onclick={() => pick(item)}
          >
            <span class="u-menu-label">
              <span>{item.label}</span>
              {#if item.hint}
                <span class="u-menu-hint u-muted">{item.hint}</span>
              {/if}
            </span>
            {#if item.shortcut}
              <Kbd combo={item.shortcut} />
            {/if}
            {#if item.checked}
              <span class="u-menu-check"><Icon name="check" /></span>
            {/if}
          </button>
        {/if}
      {/each}
    </div>
  {/if}
</div>
