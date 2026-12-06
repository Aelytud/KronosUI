<script lang="ts" module>
  export interface SwitcherItem {
    id: string;
    label: string;
    sub?: string;
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { scale } from 'svelte/transition';
  import { reducedMotion } from '../platform/motion.js';
  import Icon from './Icon.svelte';

  /**
   * Cloudflare account switcher: a quiet trigger in the sidebar head that opens a
   * 288px popover with a search row, the list with the current entry checked, and
   * an optional create action. Without `items` it stays a plain button (`onclick`).
   */
  interface Props {
    name: string;
    sub?: string;
    onclick?: () => void;
    /** Entries to switch between. Turns the trigger into a popover. */
    items?: SwitcherItem[];
    /** Id of the current entry (checked, highlighted on open). */
    current?: string;
    onselect?: (id: string, item: SwitcherItem) => void;
    /** Adds the "+ Create" row under a hairline. */
    onCreate?: () => void;
    createLabel?: string;
    /** Search row: always (true), never (false) or from 6 entries on ('auto'). */
    searchable?: boolean | 'auto';
    searchPlaceholder?: string;
    /** Trigger look: sidebar head (wordmark + sub) or breadcrumb (one label). */
    variant?: 'brand' | 'crumb';
    align?: 'start' | 'end';
    open?: boolean;
    class?: string;
  }

  let {
    name,
    sub,
    onclick,
    items,
    current,
    onselect,
    onCreate,
    createLabel = 'Create',
    searchable = true,
    searchPlaceholder = 'Search…',
    variant = 'brand',
    align = 'start',
    open = $bindable(false),
    class: className = ''
  }: Props = $props();

  const uid = $props.id();
  const listId = `k-sw-list-${uid}`;
  let rootEl = $state<HTMLDivElement | null>(null);
  let triggerEl = $state<HTMLButtonElement | null>(null);
  let popEl = $state<HTMLDivElement | null>(null);
  let inputEl = $state<HTMLInputElement | null>(null);
  let listEl = $state<HTMLDivElement | null>(null);
  let query = $state('');
  let active = $state(0);
  let pos = $state({ top: 0, left: 0 });
  let typeBuffer = '';
  let typeTimer: ReturnType<typeof setTimeout> | null = null;

  const isPopover = $derived(Array.isArray(items));
  const showSearch = $derived(
    searchable === 'auto' ? (items?.length ?? 0) > 5 : Boolean(searchable)
  );
  const filtered = $derived.by(() => {
    const list = items ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (it) => it.label.toLowerCase().includes(q) || (it.sub?.toLowerCase().includes(q) ?? false)
    );
  });
  /** Rows the keyboard walks: the entries, then the create action. */
  const rowCount = $derived(filtered.length + (onCreate ? 1 : 0));

  /** Moves the popover to <body> so no clipping or stacking context of the sidebar applies. */
  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  }

  function dur(ms: number): number {
    return reducedMotion() ? 0 : ms;
  }

  function place(): void {
    if (!triggerEl) return;
    const r = triggerEl.getBoundingClientRect();
    const width = 288;
    const left = align === 'end' ? r.right - width : r.left;
    pos = {
      top: r.bottom + 6,
      left: Math.max(8, Math.min(left, window.innerWidth - width - 8))
    };
  }

  async function show(): Promise<void> {
    query = '';
    const idx = filtered.findIndex((it) => it.id === current);
    active = idx >= 0 ? idx : 0;
    place();
    open = true;
    await tick();
    if (showSearch) inputEl?.focus();
    else listEl?.focus();
    scrollActive();
  }

  function hide(refocus = true): void {
    open = false;
    if (refocus) triggerEl?.focus();
  }

  function toggle(): void {
    if (!isPopover) {
      onclick?.();
      return;
    }
    if (open) hide(false);
    else void show();
  }

  function choose(index: number): void {
    if (index === filtered.length && onCreate) {
      hide();
      onCreate();
      return;
    }
    const item = filtered[index];
    if (!item) return;
    hide();
    if (item.id !== current) onselect?.(item.id, item);
  }

  function scrollActive(): void {
    const el = popEl?.querySelector<HTMLElement>(`[data-row="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }

  function move(next: number): void {
    if (rowCount === 0) return;
    active = (next + rowCount) % rowCount;
    void tick().then(scrollActive);
  }

  function typeahead(char: string): void {
    if (typeTimer) clearTimeout(typeTimer);
    typeBuffer += char.toLowerCase();
    typeTimer = setTimeout(() => (typeBuffer = ''), 600);
    const start = typeBuffer.length === 1 ? active + 1 : active;
    for (let i = 0; i < filtered.length; i++) {
      const idx = (start + i) % filtered.length;
      const item = filtered[idx];
      if (item && item.label.toLowerCase().startsWith(typeBuffer)) {
        move(idx);
        return;
      }
    }
  }

  function onPopKey(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        move(active + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        move(active - 1);
        break;
      case 'Home':
        if (!showSearch) {
          event.preventDefault();
          move(0);
        }
        break;
      case 'End':
        if (!showSearch) {
          event.preventDefault();
          move(rowCount - 1);
        }
        break;
      case 'Enter':
        event.preventDefault();
        choose(active);
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        hide();
        break;
      case 'Tab':
        hide(false);
        break;
      default:
        if (!showSearch && event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
          typeahead(event.key);
        }
    }
  }

  function onTriggerKey(event: KeyboardEvent): void {
    if (!isPopover || open) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      void show();
    }
  }

  $effect(() => {
    if (!open || typeof document === 'undefined') return;
    const onDown = (e: PointerEvent) => {
      const t = e.target;
      if (!(t instanceof Node)) return;
      if (rootEl?.contains(t) || popEl?.contains(t)) return;
      hide(false);
    };
    const onLayout = () => place();
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('resize', onLayout);
    window.addEventListener('scroll', onLayout, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('resize', onLayout);
      window.removeEventListener('scroll', onLayout, true);
    };
  });
</script>

<div bind:this={rootEl} class={['u-switcher-root', className].filter(Boolean).join(' ')}>
  <button
    bind:this={triggerEl}
    type="button"
    class={['u-switcher', variant === 'crumb' ? 'is-crumb' : '', open ? 'is-open' : '']
      .filter(Boolean)
      .join(' ')}
    aria-haspopup={isPopover ? 'listbox' : undefined}
    aria-expanded={isPopover ? open : undefined}
    aria-controls={isPopover && open ? listId : undefined}
    onclick={toggle}
    onkeydown={onTriggerKey}
  >
    {#if variant === 'crumb'}
      <span class="u-switcher-label">{name}</span>
    {:else}
      <span class="u-wordmark">{name}</span>
      {#if sub}
        <span class="u-switcher-sub">{sub}</span>
      {/if}
    {/if}
    <Icon name="chevrons-up-down" class="u-switcher-caret" />
  </button>
</div>

{#if isPopover && open}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={popEl}
    class={['u-surface', 'u-switch-pop', align === 'end' ? 'is-end' : ''].filter(Boolean).join(' ')}
    style:top="{pos.top}px"
    style:left="{pos.left}px"
    onkeydown={onPopKey}
    use:portal
    in:scale={{ start: 0.96, opacity: 0, duration: dur(150), easing: cubicOut }}
    out:scale={{ start: 0.96, opacity: 0, duration: dur(100), easing: cubicIn }}
  >
    {#if showSearch}
      <label class="u-switch-search">
        <Icon name="search" />
        <input
          bind:this={inputEl}
          bind:value={query}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={rowCount > 0 ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          autocomplete="off"
          spellcheck="false"
          placeholder={searchPlaceholder}
          oninput={() => (active = 0)}
        />
      </label>
    {/if}
    <div
      bind:this={listEl}
      id={listId}
      class="u-switch-list"
      role="listbox"
      tabindex={showSearch ? -1 : 0}
      aria-activedescendant={!showSearch && rowCount > 0 ? `${listId}-${active}` : undefined}
    >
      {#each filtered as item, i (item.id)}
        {@const selected = item.id === current}
        <div
          id="{listId}-{i}"
          data-row={i}
          role="option"
          tabindex="-1"
          aria-selected={selected}
          class={['u-option', selected ? 'is-selected' : '', i === active ? 'is-highlighted' : '']
            .filter(Boolean)
            .join(' ')}
          onpointermove={() => (active = i)}
          onclick={() => choose(i)}
          onkeydown={() => {}}
        >
          <span class="u-option-text">
            <span class="u-option-label">{item.label}</span>
            {#if item.sub}<span class="u-option-sub">{item.sub}</span>{/if}
          </span>
          {#if selected}
            <Icon name="check" class="u-option-check" />
          {/if}
        </div>
      {:else}
        <div class="u-switch-empty">No matches for “{query}”</div>
      {/each}
    </div>
    {#if onCreate}
      <div class="u-surface-sep" role="separator"></div>
      <div class="u-switch-foot">
        <div
          id="{listId}-{filtered.length}"
          data-row={filtered.length}
          role="option"
          tabindex="-1"
          aria-selected="false"
          class={['u-option', 'is-action', active === filtered.length ? 'is-highlighted' : '']
            .filter(Boolean)
            .join(' ')}
          onpointermove={() => (active = filtered.length)}
          onclick={() => choose(filtered.length)}
          onkeydown={() => {}}
        >
          <Icon name="plus" class="u-option-icon" />
          <span class="u-option-label">{createLabel}</span>
        </div>
      </div>
    {/if}
  </div>
{/if}
