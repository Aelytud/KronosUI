<script lang="ts">
  import { topLayer } from '../platform/anchored.js';
  import type { Snippet } from 'svelte';
  import { tick } from 'svelte';
  import type { MenuItem } from '../platform/types.js';
  import Kbd from './Kbd.svelte';

  /**
   * Right-click (or long-press, or Shift+F10 / the context-menu key) menu for the wrapped
   * area: rows, files, cards. Items come from `items`, or per target from `itemsFor`.
   */
  interface Props {
    items?: MenuItem[];
    /** Build the menu from the element that was clicked (e.g. read a data-id). */
    itemsFor?: (target: HTMLElement) => MenuItem[];
    disabled?: boolean;
    children: Snippet;
    class?: string;
  }

  let { items = [], itemsFor, disabled = false, children, class: className = '' }: Props = $props();

  let open = $state(false);
  let x = $state(0);
  let y = $state(0);
  let current = $state<MenuItem[]>([]);
  let menuEl = $state<HTMLDivElement | null>(null);
  let returnFocus: HTMLElement | null = null;
  let pressTimer = 0;

  /** Text fields keep the browser's own menu: paste, spelling. */
  function entriesAt(target: HTMLElement): MenuItem[] {
    if (disabled || target.closest('input, textarea, [contenteditable]:not([contenteditable="false"])')) return [];
    return itemsFor ? itemsFor(target) : items;
  }

  async function show(entries: MenuItem[], px: number, py: number): Promise<void> {
    current = entries;
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    x = px;
    y = py;
    open = true;
    await tick();
    if (!menuEl) return;
    // Keep the menu on screen.
    const r = menuEl.getBoundingClientRect();
    if (r.right > window.innerWidth - 8) x = Math.max(8, window.innerWidth - r.width - 8);
    if (r.bottom > window.innerHeight - 8) y = Math.max(8, window.innerHeight - r.height - 8);
    menuEl.querySelector<HTMLElement>('[role^="menuitem"]:not([disabled])')?.focus({ preventScroll: true });
  }

  function hide(refocus = true): void {
    open = false;
    if (refocus) returnFocus?.focus();
  }

  function onContext(e: MouseEvent): void {
    const entries = entriesAt(e.target as HTMLElement);
    if (entries.length === 0) return;
    e.preventDefault();
    void show(entries, e.clientX, e.clientY);
  }

  function onKey(e: KeyboardEvent): void {
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      const t = e.target as HTMLElement;
      const entries = entriesAt(t);
      if (entries.length === 0) return;
      e.preventDefault();
      const r = t.getBoundingClientRect();
      void show(entries, r.left + 8, r.bottom);
    }
  }

  function onTouchStart(e: TouchEvent): void {
    const t = e.touches[0];
    const entries = entriesAt(e.target as HTMLElement);
    if (!t || entries.length === 0) return;
    pressTimer = window.setTimeout(() => void show(entries, t.clientX, t.clientY), 500);
  }
  function cancelPress(): void {
    window.clearTimeout(pressTimer);
  }

  function pick(item: MenuItem): void {
    if (item.disabled) return;
    hide();
    item.onSelect?.();
  }

  function onMenuKey(e: KeyboardEvent): void {
    const rows = [...(menuEl?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([disabled])') ?? [])];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Tab') {
      e.preventDefault();
      hide();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      rows[(at + 1) % rows.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      rows[(at - 1 + rows.length) % rows.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      rows[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      rows.at(-1)?.focus();
    }
  }

  $effect(() => {
    if (!open) return;
    // Scrolling the page closes the menu, but not a scroll still settling from the click.
    const openedAt = performance.now();
    const onScroll = () => {
      if (performance.now() - openedAt > 200) hide(false);
    };
    window.addEventListener('scroll', onScroll, true);
    const onBlur = () => hide(false);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('blur', onBlur);
    };
  });
</script>

<div
  class={['u-ctx-area', className].filter(Boolean).join(' ')}
  role="presentation"
  oncontextmenu={onContext}
  onkeydown={onKey}
  ontouchstart={onTouchStart}
  ontouchend={cancelPress}
  ontouchmove={cancelPress}
>
  {@render children()}
</div>

{#if open}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    bind:this={menuEl}
    use:topLayer={{ root: menuEl, onclose: (why) => hide(why === 'escape') }}
    class="u-menu u-ctx-menu"
    role="menu"
    tabindex="-1"
    style:left={`${x}px`}
    style:top={`${y}px`}
    onkeydown={onMenuKey}
  >
    {#each current as item, i (i)}
      {#if item.separator}
        <div class="u-menu-sep" role="separator"></div>
      {:else if item.heading}
        <div class="u-menu-heading">{item.heading}</div>
      {:else}
        <button
          type="button"
          role="menuitem"
          tabindex="-1"
          disabled={item.disabled}
          class={['u-menu-item', item.danger ? 'is-danger' : ''].filter(Boolean).join(' ')}
          onclick={() => pick(item)}
        >
          <span class="u-menu-label"><span>{item.label}</span></span>
          {#if item.shortcut}<Kbd combo={item.shortcut} />{/if}
        </button>
      {/if}
    {/each}
  </div>
{/if}
