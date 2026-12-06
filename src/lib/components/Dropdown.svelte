<script lang="ts">
  import type { Snippet } from 'svelte';
  import { tick } from 'svelte';
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { scale } from 'svelte/transition';
  import { reducedMotion } from '../platform/motion.js';
  import type { MenuItem } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import Kbd from './Kbd.svelte';

  interface Props {
    items: MenuItem[];
    align?: 'start' | 'end';
    /** Kept for compatibility: the menu now floats 6px below the trigger in every case. */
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
  let menuEl = $state<HTMLDivElement | null>(null);
  let active = $state(-1);
  let typeBuffer = '';
  let typeTimer: ReturnType<typeof setTimeout> | null = null;

  /** Indexes of rows the keyboard can land on. */
  const selectable = $derived(
    items.map((it, i) => (it.separator || it.heading || it.disabled ? -1 : i)).filter((i) => i >= 0)
  );

  function dur(ms: number): number {
    return reducedMotion() ? 0 : ms;
  }

  function toggle(): void {
    open = !open;
  }

  function pick(item: MenuItem): void {
    if (item.disabled) return;
    item.onSelect?.();
    onselect?.(item);
    close();
  }

  function close(refocus = true): void {
    open = false;
    if (refocus) rootEl?.querySelector<HTMLElement>('button, [tabindex]')?.focus();
  }

  function step(dir: 1 | -1): void {
    if (selectable.length === 0) return;
    const at = selectable.indexOf(active);
    const next = at < 0 ? (dir === 1 ? 0 : selectable.length - 1) : (at + dir + selectable.length) % selectable.length;
    const target = selectable[next];
    if (target !== undefined) focusRow(target);
  }

  function focusRow(index: number): void {
    active = index;
    void tick().then(() => menuEl?.querySelector<HTMLElement>(`[data-row="${index}"]`)?.focus());
  }

  function typeahead(char: string): void {
    if (typeTimer) clearTimeout(typeTimer);
    typeBuffer += char.toLowerCase();
    typeTimer = setTimeout(() => (typeBuffer = ''), 600);
    const at = Math.max(0, selectable.indexOf(active));
    const start = typeBuffer.length === 1 ? at + 1 : at;
    for (let i = 0; i < selectable.length; i++) {
      const idx = selectable[(start + i) % selectable.length];
      const item = idx !== undefined ? items[idx] : undefined;
      if (idx !== undefined && item && (item.label ?? '').toLowerCase().startsWith(typeBuffer)) {
        focusRow(idx);
        return;
      }
    }
  }

  $effect(() => {
    if (!open) {
      active = -1;
      return;
    }
    const current = items.findIndex((it) => it.active || it.checked);
    active = current >= 0 && selectable.includes(current) ? current : -1;
  });

  $effect(() => {
    if (!open || typeof document === 'undefined') return;
    const onOutside = (e: MouseEvent) => {
      if (rootEl && e.target instanceof Node && !rootEl.contains(e.target)) {
        open = false;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        step(-1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        const first = selectable[0];
        if (first !== undefined) focusRow(first);
      } else if (e.key === 'End') {
        e.preventDefault();
        const last = selectable[selectable.length - 1];
        if (last !== undefined) focusRow(last);
      } else if (e.key === 'Tab') {
        open = false;
      } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && e.key !== ' ') {
        typeahead(e.key);
      }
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
    <div
      bind:this={menuEl}
      class="u-menu"
      role="menu"
      in:scale={{ start: 0.96, opacity: 0, duration: dur(150), easing: cubicOut }}
      out:scale={{ start: 0.96, opacity: 0, duration: dur(100), easing: cubicIn }}
    >
      {#each items as item, i}
        {#if item.separator}
          <div class="u-menu-sep" role="separator"></div>
        {:else if item.heading}
          <div class="u-menu-heading">{item.heading}</div>
        {:else}
          <button
            type="button"
            role={item.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'}
            aria-checked={item.checked !== undefined ? item.checked : undefined}
            data-row={i}
            tabindex={i === active ? 0 : -1}
            disabled={item.disabled}
            class={[
              'u-menu-item',
              item.danger ? 'is-danger' : '',
              item.active ? 'is-selected' : '',
              i === active ? 'is-highlighted' : ''
            ]
              .filter(Boolean)
              .join(' ')}
            onpointermove={() => {
              if (active !== i) focusRow(i);
            }}
            onclick={() => pick(item)}
          >
            <span class="u-menu-label">
              <span>{item.label}</span>
              {#if item.hint}
                <span class="u-menu-hint">{item.hint}</span>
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
