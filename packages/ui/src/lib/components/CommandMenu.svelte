<script lang="ts">
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { fade, fly } from 'svelte/transition';
  import { topLayer } from '../platform/anchored.js';
  import { reducedMotion } from '../platform/motion.js';
  import { registerHotkey } from '../platform/hotkeys.svelte.js';
  import type { CommandGroup, CommandItem } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import Kbd from './Kbd.svelte';

  interface Props {
    groups: CommandGroup[];
    open?: boolean;
    placeholder?: string;
    overlay?: boolean;
    hotkey?: string;
    onrun?: (item: CommandItem) => void;
  }

  let {
    groups,
    open = $bindable(false),
    placeholder = 'Type a command or search…',
    overlay = true,
    hotkey = 'mod+k',
    onrun
  }: Props = $props();

  let query = $state('');
  let activeFlatIndex = $state(0);
  let inputEl = $state<HTMLInputElement | null>(null);

  const filteredGroups = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({
        title: g.title,
        items: g.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            (item.hint?.toLowerCase().includes(q) ?? false) ||
            g.title.toLowerCase().includes(q)
        )
      }))
      .filter((g) => g.items.length > 0);
  });

  const flatItems = $derived(filteredGroups.flatMap((g) => g.items));

  let before: Element | null = null;
  function openMenu(): void {
    before = document.activeElement;
    query = '';
    activeFlatIndex = 0;
    open = true;
    queueMicrotask(() => inputEl?.focus());
  }

  function closeMenu(): void {
    open = false;
    if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    before = null;
  }

  function runItem(item: CommandItem): void {
    item.onRun?.();
    onrun?.(item);
    if (overlay) closeMenu();
  }

  function dur(ms: number): number {
    return reducedMotion() ? 0 : ms;
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (flatItems.length > 0) {
        activeFlatIndex = (activeFlatIndex + 1) % flatItems.length;
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (flatItems.length > 0) {
        activeFlatIndex = (activeFlatIndex - 1 + flatItems.length) % flatItems.length;
      }
    } else if (event.key === 'Home') {
      event.preventDefault();
      activeFlatIndex = 0;
    } else if (event.key === 'End') {
      event.preventDefault();
      activeFlatIndex = Math.max(flatItems.length - 1, 0);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = flatItems[activeFlatIndex];
      if (target) runItem(target);
    }
  }

  $effect(() => {
    if (!overlay || !hotkey) return;
    return registerHotkey(
      hotkey,
      () => {
        if (open) closeMenu();
        else openMenu();
      },
      { label: 'Command menu', group: 'Global', inInput: true }
    );
  });

  $effect(() => {
    if (typeof window === 'undefined' || !overlay) return;
    const onEvent = () => openMenu();
    window.addEventListener('kronos:command', onEvent);
    return () => window.removeEventListener('kronos:command', onEvent);
  });
</script>

{#snippet menuCard()}
  <div class="u-cmd" role="dialog" aria-label="Command menu">
    <div class="u-cmd-input">
      <Icon name="search" />
      <input
        bind:this={inputEl}
        type="text"
        bind:value={query}
        {placeholder}
        oninput={() => (activeFlatIndex = 0)}
        onkeydown={handleKeydown}
      />
      <Kbd combo="esc" />
    </div>
    <div class="u-cmd-list">
      {#if flatItems.length === 0}
        <div class="u-cmd-empty">No matching commands for “{query}”.</div>
      {:else}
        {#each filteredGroups as group}
          <div class="u-cmd-group-title">{group.title}</div>
          {#each group.items as item}
            {@const idx = flatItems.indexOf(item)}
            <button
              type="button"
              class={['u-cmd-item', idx === activeFlatIndex ? 'is-active' : ''].filter(Boolean).join(' ')}
              onmouseenter={() => (activeFlatIndex = idx)}
              onclick={() => runItem(item)}
            >
              <span class="u-cmd-label">{item.label}</span>
              {#if item.hint}
                <span class="u-cmd-hint u-muted">{item.hint}</span>
              {/if}
              {#if item.shortcut}
                <Kbd combo={item.shortcut} />
              {/if}
            </button>
          {/each}
        {/each}
      {/if}
    </div>
    <div class="u-cmd-foot">
      <span><Kbd combo="up" /><Kbd combo="down" /> Navigate</span>
      <span><Kbd combo="enter" /> Run</span>
      <span><Kbd combo="esc" /> Close</span>
    </div>
  </div>
{/snippet}

{#if !overlay}
  {@render menuCard()}
{:else if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    use:topLayer={{ modal: true, onclose: closeMenu }}
    class="u-cmd-scrim"
    in:fade={{ duration: dur(160), easing: cubicOut }}
    out:fade={{ duration: dur(120), easing: cubicIn }}
    onclick={(e) => {
      if (e.target === e.currentTarget) closeMenu();
    }}
  >
    <div
      class="u-cmd-wrap"
      in:fly={{ y: -8, opacity: 0, duration: dur(200), easing: cubicOut }}
      out:fly={{ y: -4, opacity: 0, duration: dur(120), easing: cubicIn }}
    >
      {@render menuCard()}
    </div>
  </div>
{/if}
