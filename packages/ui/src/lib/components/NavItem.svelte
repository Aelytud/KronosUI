<script lang="ts">
  import { onMount, untrack, type Snippet } from 'svelte';
  import { flipChildren } from '../platform/flip.js';
  import { registerHotkey } from '../platform/hotkeys.svelte.js';
  import type { NavItemDef, RailIconName } from '../platform/types.js';
  import Count from './Count.svelte';
  import Icon from './Icon.svelte';
  import NavItem from './NavItem.svelte';
  import { getSidebarContext } from './Sidebar.svelte';
  import Tooltip from './Tooltip.svelte';

  interface Props {
    id?: string;
    href?: string;
    active?: boolean;
    count?: number;
    shortcut?: string;
    label?: string;
    badge?: string;
    onclick?: () => void;
    /** Leading 16px icon (top level only; nested items are text only). */
    icon?: RailIconName;
    /** Second line under the label, 10.5px muted. */
    sub?: string;
    /** Nested pages: turns the item into a collapsible group. */
    items?: NavItemDef[];
    /** Open state of a group; bindable. Defaults to open when a child is active. */
    open?: boolean;
    /** Set by a parent group; renders the compact nested style. */
    nested?: boolean;
    children?: Snippet;
  }

  let {
    id,
    href,
    active = false,
    count,
    shortcut,
    label,
    badge,
    onclick,
    icon,
    sub,
    items,
    open: openProp = $bindable(),
    nested = false,
    children
  }: Props = $props();

  const sidebar = getSidebarContext();
  const collapsed = $derived(Boolean(sidebar?.collapsed) && !nested);
  const isGroup = $derived(Boolean(items && items.length));
  const childActive = $derived(Boolean(items?.some((c) => c.active || c.children?.some((g) => g.active))));
  const storeKey = $derived(`kronos:nav-open:${id ?? label ?? ''}`);

  let el = $state<HTMLAnchorElement | HTMLButtonElement | null>(null);
  const regionId = `u-nav-sub-${Math.random().toString(36).slice(2, 9)}`;

  // Own state, so a parent re-rendering its items (open: undefined) cannot close the group.
  // Order: explicit prop, then what the user left it at, then "open if it holds the current page".
  let open = $state(false);
  onMount(() => {
    if (!isGroup) return;
    if (openProp !== undefined) {
      open = openProp;
      return;
    }
    let stored: string | null = null;
    try {
      stored = typeof localStorage !== 'undefined' ? localStorage.getItem(storeKey) : null;
    } catch {
      stored = null;
    }
    open = stored === null ? childActive : stored === '1';
  });
  // A parent that controls the group still wins when it sets a value.
  $effect(() => {
    if (openProp !== undefined) open = openProp;
  });

  // Navigating into a closed group (hotkey, command menu) opens it.
  $effect(() => {
    if (isGroup && childActive && !untrack(() => open)) open = true;
  });

  function toggle(): void {
    if (collapsed) {
      // The icon rail has no room for children: widen the sidebar and show the group.
      sidebar?.expand();
      open = true;
    } else {
      open = !open;
    }
    if (openProp !== undefined) openProp = open;
    try {
      localStorage.setItem(storeKey, open ? '1' : '0');
    } catch {
      /* private mode: the state just isn't remembered */
    }
    onclick?.();
  }

  $effect(() => {
    if (!shortcut) return;
    return registerHotkey(
      shortcut,
      () => {
        el?.click();
      },
      { label: label ?? 'Navigate', group: 'Go to' }
    );
  });

  const itemClass = $derived(
    [
      'u-nav-item',
      nested ? 'is-nested' : '',
      active ? 'is-active' : '',
      isGroup ? 'is-group' : '',
      isGroup && open ? 'is-open' : '',
      childActive ? 'has-active' : '',
      sub ? 'has-sub' : ''
    ]
      .filter(Boolean)
      .join(' ')
  );
  // Tooltip only when the sidebar shows icons alone. Expanded, the label is already there and a
  // tooltip would only stick out over the page; shortcuts are listed in the shortcut help.
  const tipLabel = $derived(collapsed ? label : undefined);
</script>

{#snippet itemContent()}
  {#if icon && !nested}<Icon name={icon} class="u-nav-icon" />{/if}
  <span class="u-nav-text">
    <span class="u-nav-label">
      {#if children}{@render children()}{:else if label}{label}{/if}
    </span>
    {#if sub}<span class="u-nav-sub">{sub}</span>{/if}
  </span>
  {#if badge}<span class="u-nav-badge">{badge}</span>{/if}
  {#if count !== undefined}
    <Count>{count}</Count>
  {/if}
  {#if isGroup}<Icon name="chevron" class="u-nav-chevron u-icon-xs" />{/if}
{/snippet}

{#snippet itemNode()}
  {#if isGroup}
    <button
      bind:this={el}
      type="button"
      class={itemClass}
      aria-expanded={open}
      aria-controls={regionId}
      onclick={toggle}
    >
      {#if collapsed && childActive}<span class="u-active-pill" aria-hidden="true"></span>{/if}
      {@render itemContent()}
    </button>
  {:else if href}
    <a
      bind:this={el}
      {href}
      aria-current={active ? 'page' : undefined}
      class={itemClass}
      onclick={onclick}
    >
      {#if active}<span class="u-active-pill" aria-hidden="true"></span>{/if}
      {@render itemContent()}
    </a>
  {:else}
    <button
      bind:this={el}
      type="button"
      aria-current={active ? 'page' : undefined}
      class={itemClass}
      onclick={onclick}
    >
      {#if active}<span class="u-active-pill" aria-hidden="true"></span>{/if}
      {@render itemContent()}
    </button>
  {/if}
{/snippet}

<li class="u-nav-li">
  <Tooltip label={tipLabel} shortcut={collapsed ? shortcut : undefined} side="right" block>
    {@render itemNode()}
  </Tooltip>
  {#if isGroup && items}
    <div
      id={regionId}
      class={['u-nav-region', open && !collapsed ? 'is-open' : ''].filter(Boolean).join(' ')}
      role="region"
      aria-label={label}
      aria-hidden={!open || collapsed}
      inert={!open || collapsed}
    >
      <div class="u-nav-region-clip">
        <ul class="u-nav-submenu" role="list" use:flipChildren>
          <li class="u-nav-guide" aria-hidden="true"></li>
          {#each items as child (child.id ?? child.href ?? child.label)}
            <NavItem
              id={child.id}
              href={child.href}
              active={child.active}
              count={child.count}
              shortcut={child.shortcut}
              label={child.label}
              badge={child.badge}
              sub={child.sub}
              onclick={child.onClick}
              nested
            />
          {/each}
        </ul>
      </div>
    </div>
  {/if}
</li>
