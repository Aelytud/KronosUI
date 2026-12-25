<script lang="ts">
  import { tick } from 'svelte';
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { scale } from 'svelte/transition';
  import { anchored } from '../platform/anchored.js';
  import { reducedMotion } from '../platform/motion.js';
  import { getKronosTheme, setKronosTheme } from '../platform/theme.svelte.js';
  import { KRONOS_THEMES, type KronosThemeId } from '../tokens.js';
  import type { MenuItem } from '../platform/types.js';
  import Avatar from './Avatar.svelte';
  import Icon from './Icon.svelte';
  import Kbd from './Kbd.svelte';
  import Tooltip from './Tooltip.svelte';

  /**
   * The signed-in person: avatar, name and a second line, with a popover
   * for the account, the theme and signing out. In the sidebar it sits at
   * the foot and opens upward; in the top bar only the avatar shows and the
   * popover drops down from the right edge.
   */
  interface Props {
    name: string;
    /** Second line, e.g. the username or "admins · fra-01". */
    sub?: string;
    email?: string;
    collapsed?: boolean;
    /** Rows of the popover under the theme picker. */
    items?: MenuItem[];
    /** Show the theme picker in the popover. */
    themes?: boolean;
    /** Icon button next to the name, e.g. settings. */
    settingsHref?: string;
    /** sidebar: full row at the foot of the sidebar. topbar: avatar only, popover drops down to the right edge. */
    placement?: 'sidebar' | 'topbar';
    /** Folds the sidebar: adds the fold button as a part of this box. */
    onfold?: () => void;
  }

  let { name, sub, email, collapsed = false, items = [], themes = true, settingsHref, placement = 'sidebar', onfold }: Props = $props();
  const top = $derived(placement === 'topbar');

  const rows = $derived(items[0]?.separator ? items.slice(1) : items);

  let open = $state(false);
  let rootEl = $state<HTMLDivElement | null>(null);
  let popEl = $state<HTMLDivElement | null>(null);
  const theme = $derived(getKronosTheme());
  const dur = (ms: number) => (reducedMotion() ? 0 : ms);
  /** In the full sidebar the menu is attached to the row and grows upward over the content. */
  const attached = $derived(!top && !collapsed);
  /**
   * The same movement as the menu under the logo, only upward: the stylesheet holds the rows at the
   * foot and only the upper edge moves. The lower padding stays, or the rows would drift with it.
   */
  function unroll(node: Element) {
    const { height, paddingTop } = getComputedStyle(node);
    const [h, p] = [Number.parseFloat(height), Number.parseFloat(paddingTop)];
    return { duration: dur(200), easing: cubicOut, css: (t: number) => `overflow: hidden; min-height: 0; height: ${t * h}px; padding-top: ${t * p}px;` };
  }
  function popIn(node: Element) {
    return attached ? unroll(node) : scale(node, { start: 0.96, opacity: 0, duration: dur(160), easing: cubicOut });
  }
  function popOut(node: Element) {
    return attached ? unroll(node) : scale(node, { start: 0.97, opacity: 0, duration: dur(100), easing: cubicIn });
  }

  async function toggle(): Promise<void> {
    open = !open;
    if (open) {
      await tick();
      popEl?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
    }
  }

  function pick(item: MenuItem): void {
    if (item.disabled) return;
    open = false;
    item.onSelect?.();
  }

  $effect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const rows = [...(popEl?.querySelectorAll<HTMLElement>('[data-row]') ?? [])];
        if (!rows.length) return;
        e.preventDefault();
        const at = rows.indexOf(document.activeElement as HTMLElement);
        const next = e.key === 'ArrowDown' ? (at + 1) % rows.length : (at - 1 + rows.length) % rows.length;
        rows[next]?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  });
</script>

<div bind:this={rootEl} class={['u-acct', top ? 'is-topbar' : collapsed ? 'is-collapsed' : 'is-attached', open ? 'is-open' : '', onfold ? 'has-fold' : ''].filter(Boolean).join(' ')}>
  <Tooltip label={(collapsed || top) && !open ? name : undefined} side={top ? 'bottom' : 'right'} block={!top}>
    <button type="button" class="u-acct-me" aria-haspopup="menu" aria-expanded={open} aria-label={top ? `Account: ${name}` : undefined} onclick={toggle}>
      <Avatar {name} {email} size={32} />
      {#if !collapsed && !top}
        <span class="u-acct-text">
          <span class="u-acct-name">{name}</span>
          {#if sub}<span class="u-acct-sub">{sub}</span>{/if}
        </span>
        <Icon name="chevron-up" size={14} class="u-acct-caret" />
      {/if}
    </button>
  </Tooltip>
  {#if settingsHref && !collapsed && !top}
    <Tooltip label="Settings" side="top">
      <a class="u-acct-icon" href={settingsHref} aria-label="Settings"><Icon name="sliders" size={16} /></a>
    </Tooltip>
  {/if}

  {#if onfold}
    {@const foldLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
    <Tooltip label={foldLabel} shortcut="mod+b" side="right">
      <button type="button" class="u-sidebar-trigger" aria-label={foldLabel} aria-expanded={!collapsed} onclick={() => { open = false; onfold(); }}>
        <Icon name="panel-left" size={16} />
      </button>
    </Tooltip>
  {/if}

  {#if open}
    <div
      bind:this={popEl}
      use:anchored={{ place: attached ? 'joined-up' : top ? 'auto' : 'css', align: 'end', gap: 8, onclose: () => (open = false) }}
      class="u-acct-pop u-menu"
      role="menu"
      in:popIn
      out:popOut
    >
      {#if !attached}
        <div class="u-acct-card">
          <Avatar {name} {email} size={40} />
          <span class="u-acct-text">
            <span class="u-acct-name">{name}</span>
            {#if email}<span class="u-acct-sub">{email}</span>{:else if sub}<span class="u-acct-sub">{sub}</span>{/if}
          </span>
        </div>
      {/if}

      {#if themes}
        {#if !attached}<div class="u-menu-sep" role="separator"></div>{/if}
        <div class="u-menu-heading">Theme</div>
        <div class="u-acct-themes" role="radiogroup" aria-label="Theme">
          {#each KRONOS_THEMES as t, i (t.id)}
            <button
              type="button"
              role="radio"
              aria-checked={theme === t.id}
              data-row
              data-first={i === 0 ? '' : undefined}
              class={['u-acct-theme', theme === t.id ? 'is-on' : ''].filter(Boolean).join(' ')}
              onclick={() => setKronosTheme(t.id as KronosThemeId)}
            >
              <span class="u-acct-swatch" data-swatch={t.id} aria-hidden="true"><i></i></span>
              <span>{t.name}</span>
            </button>
          {/each}
        </div>
        {#if rows.length}<div class="u-menu-sep" role="separator"></div>{/if}
      {/if}

      {#each rows as item, i}
        {#if item.separator}
          <div class="u-menu-sep" role="separator"></div>
        {:else if item.heading}
          <div class="u-menu-heading">{item.heading}</div>
        {:else}
          <button
            type="button"
            role="menuitem"
            data-row
            data-first={!themes && i === 0 ? '' : undefined}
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
</div>
