<script lang="ts" module>
  import type { RailIconName } from '../platform/types.js';

  export interface ShellCrumb {
    label: string;
    href?: string;
    onclick?: () => void;
    /** Leading icon (Cloudflare shows the product icon on the first crumb). */
    icon?: RailIconName;
    /** Renders the crumb as a switcher ("Production ⇕"). With `items` it opens a popover. */
    switcher?: boolean;
    items?: { id: string; label: string; sub?: string }[];
    current?: string;
    onselect?: (id: string) => void;
  }

  export interface ShellLink {
    label: string;
    icon?: RailIconName;
    href?: string;
    onclick?: () => void;
    /** Icon-only square button; the label becomes the tooltip. */
    iconOnly?: boolean;
    /** Small dot on the icon: something needs attention. */
    dot?: boolean;
    external?: boolean;
  }

  const COLLAPSE_KEY = 'kronos:sidebar';
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { isMac, registerHotkey } from '../platform/hotkeys.svelte.js';
  import { slide, fade } from 'svelte/transition';
  import { cubicOut, cubicInOut } from 'svelte/easing';
  import { reducedMotion } from '../platform/motion.js';
  import {
    KRONOS_THEMES,
    getKronosTheme,
    initKronosTheme,
    isDarkTheme,
    setKronosTheme,
    toggleLightDark
  } from '../platform/theme.svelte.js';
  import type {
    AelytudAppEntry,
    AelytudPrincipal,
    CommandGroup,
    MenuItem,
    NavGroupDef,
    StatusLineSegment
  } from '../platform/types.js';
  import CommandMenu from './CommandMenu.svelte';
  import Icon from './Icon.svelte';
  import IconRail, { type RailItem } from './IconRail.svelte';
  import KronosLogo from './KronosLogo.svelte';
  import NavGroup from './NavGroup.svelte';
  import NavItem from './NavItem.svelte';
  import ShortcutHelp from './ShortcutHelp.svelte';
  import Sidebar from './Sidebar.svelte';
  import StatusLine from './StatusLine.svelte';
  import ToastViewport from './ToastViewport.svelte';
  import Tooltip from './Tooltip.svelte';
  import AccountPanel from './AccountPanel.svelte';
  import NotificationCenter, { type NotificationItem } from './NotificationCenter.svelte';
  import WorkspaceSwitcher, { type SwitcherItem } from './WorkspaceSwitcher.svelte';

  interface Props {
    appId: string;
    appName: string;
    appSub?: string;
    apps?: AelytudAppEntry[];
    navGroups?: NavGroupDef[];
    principal?: AelytudPrincipal | null;
    statusLeft?: StatusLineSegment[];
    statusRight?: StatusLineSegment[];
    commandGroups?: CommandGroup[];
    settingsHref?: string;
    accessHref?: string;
    showSidebar?: boolean;
    showRail?: boolean;
    cookieDomain?: string;
    preferredTheme?: string | null;
    onUserClick?: () => void;
    /** Adds "Sign out" to the account popover at the sidebar foot. */
    onSignOut?: () => void;
    /** Where the signed-in person sits: top right (default) or the sidebar foot. */
    accountPlacement?: 'topbar' | 'sidebar';
    /** Shows the bell in the top bar. */
    notifications?: NotificationItem[];
    onNotificationsRead?: (ids: string[]) => void;
    onNotificationsUnread?: (id: string) => void;
    onNotificationsDismiss?: (ids: string[]) => void;
    notificationsSettingsHref?: string;
    notificationsHref?: string;
    onSwitcherClick?: () => void;
    /** Entries of the account/site switcher in the sidebar head. Turns it into a popover. */
    switcherItems?: SwitcherItem[];
    switcherCurrent?: string;
    onSwitch?: (id: string) => void;
    /** Where the logo in the sidebar head links to. */
    homeHref?: string;
    /**
     * The app's own shortcuts in the brand menu, between "Home" and "Settings": three or four
     * places people jump to often ("Add device", "Event logs"). Settings, keyboard shortcuts and
     * the other apps are added by the shell.
     */
    brandLinks?: ShellLink[];
    /** Sidebar collapsed to its icon rail; bindable. Remembered in localStorage. */
    collapsed?: boolean;
    /** Show the collapse button in the sidebar foot (and the mod+B hotkey). */
    collapsible?: boolean;
    logo?: Snippet;
    sidebarFooter?: Snippet;
    /**
     * Show the top bar. Off by default: the page sheet starts at the top, the account sits at
     * the foot of the sidebar (with theme and notifications next to it, like Discord's user
     * panel), and `topbar` / `topbarLinks` move into a status block just above it.
     * Breadcrumbs (`crumbs`) only show with the top bar.
     */
    showTopbar?: boolean;
    /** Breadcrumbs in the top bar, Cloudflare style. The last plain one is the current page. */
    crumbs?: ShellCrumb[];
    /** Quiet links on the right of the top bar ("Ask AI", "Support"). */
    topbarLinks?: ShellLink[];
    /** Right side of the top bar: connection, alerts, help. */
    topbar?: Snippet;
    /** The tmux-style line at the bottom. Off by default: the top bar carries the status. */
    showStatusLine?: boolean;
    children?: Snippet;
  }

  let {
    appId,
    appName,
    appSub,
    apps = [],
    navGroups = [],
    principal = null,
    statusLeft = [],
    statusRight = [],
    commandGroups = [],
    settingsHref,
    accessHref,
    showSidebar = true,
    showRail = false,
    cookieDomain,
    preferredTheme = null,
    onUserClick,
    onSignOut,
    accountPlacement = 'topbar',
    notifications,
    onNotificationsRead,
    onNotificationsUnread,
    onNotificationsDismiss,
    notificationsSettingsHref,
    notificationsHref,
    onSwitcherClick,
    switcherItems,
    switcherCurrent,
    onSwitch,
    homeHref = '/',
    brandLinks = [],
    collapsed = $bindable(readCollapsed()),
    collapsible = true,
    logo,
    sidebarFooter,
    crumbs = [],
    topbarLinks = [],
    topbar,
    showTopbar = false,
    showStatusLine = false,
    children
  }: Props = $props();

  // ---- Notifications in the sidebar: app notifications plus toasts already shown ----
  const NOTES_KEY = 'kronos.notes.open';
  /** How many notifications the folded stack shows; the oldest of them fade out. */
  const NOTES_SHOWN = 3;
  /** Keeps a scrolling list at its bottom, where the newest entry is. */
  function stickBottom(node: HTMLElement, on: boolean) {
    const go = (v: boolean) => { if (v) requestAnimationFrame(() => (node.scrollTop = node.scrollHeight)); };
    go(on);
    return { update: go };
  }
  let notesOpen = $state(typeof localStorage !== 'undefined' && localStorage.getItem(NOTES_KEY) === 'open');
  interface Note { key: string; title: string; detail?: string; time: number; tone?: string; href?: string; read: boolean; src: 'app' | 'toast'; id: string }
  // Only the app's notifications: things that matter and stay. Short confirmations ("Saved")
  // are toasts in the corner and leave no trace here.
  const notesList = $derived<Note[]>(
    (notifications ?? [])
      .map((n) => ({ key: `a-${n.id}`, id: n.id, title: n.title, detail: n.status ? `${n.status} · ${n.detail ?? ''}`.replace(/ · $/, '') : n.detail, time: n.time, tone: n.tone, href: n.href, read: Boolean(n.read), src: 'app' as const }))
      .sort((a, b) => a.time - b.time)
  );

  const notesUnread = $derived(notesList.filter((n) => !n.read).length);
  function toggleNotes(): void {
    notesOpen = !notesOpen;
    try { localStorage.setItem(NOTES_KEY, notesOpen ? 'open' : 'closed'); } catch { /* private mode */ }
    if (notesOpen) {
      const unreadApp = (notifications ?? []).filter((n) => !n.read).map((n) => n.id);
      if (unreadApp.length) onNotificationsRead?.(unreadApp);
    }
  }
  function openNote(n: Note): void {
    if (n.src === 'app' && !n.read) onNotificationsRead?.([n.id]);
    if (n.href) follow(n.href);
  }
  function removeNote(n: Note): void {
    onNotificationsDismiss?.([n.id]);
  }
  function clearNotes(): void {
    const ids = (notifications ?? []).map((n) => n.id);
    if (ids.length) onNotificationsDismiss?.(ids);
  }
  function ago(t: number): string {
    const m = Math.round((Date.now() - t) / 60_000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60);
    return h < 24 ? `${h} h ago` : new Date(t).toLocaleDateString();
  }

  /** The menu under the app name: this app, search and help, then the other apps. */
  const otherApps = $derived(apps.filter((a) => a.id !== appId));
  let brandOpen = $state(false);
  let shortcutsOpen = $state(false);
  let brandEl = $state<HTMLDivElement | null>(null);
  $effect(() => {
    if (!brandOpen) return;
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !brandEl?.contains(e.target)) brandOpen = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') brandOpen = false;
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
    };
  });

  // effCollapsed is declared further down; read it lazily.
  const collapsedNow = (): boolean => effCollapsed;
  const accountItems = $derived<MenuItem[]>([
    ...(onUserClick ? [{ label: 'Account', shortcut: 'g u', onSelect: onUserClick }] : []),
    ...(accessHref ? [{ label: 'Access & groups', onSelect: () => follow(accessHref) }] : []),
    ...(settingsHref ? [{ label: 'Settings', onSelect: () => follow(settingsHref) }] : []),
    ...(collapsible && !showTopbar ? [{ label: collapsedNow() ? 'Expand sidebar' : 'Collapse sidebar', shortcut: 'mod+b', onSelect: () => setCollapsed(!collapsedNow()) }] : []),
    ...(onSignOut ? [{ separator: true }, { label: 'Sign out', danger: true, onSelect: onSignOut }] : [])
  ]);

  function readCollapsed(): boolean {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(COLLAPSE_KEY) === 'collapsed';
    } catch {
      return false;
    }
  }

  // Below 1100px the sidebar is an icon rail; expanding it floats over the
  // content instead of squeezing it, and the desktop preference stays as it was.
  let narrow = $state(false);
  let overlayOpen = $state(false);
  $effect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 1100px)');
    const sync = () => {
      narrow = mq.matches;
      if (!mq.matches) overlayOpen = false;
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  });
  /** Navigate like a link click, so the app's router handles it. */
  function follow(href: string): void {
    const a = document.createElement('a');
    a.href = href;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  const effCollapsed = $derived(narrow ? !overlayOpen : collapsed);

  function setCollapsed(next: boolean): void {
    brandOpen = false; // the panel sits elsewhere in the other state
    if (narrow) {
      overlayOpen = !next;
      return;
    }
    collapsed = next;
    try {
      localStorage.setItem(COLLAPSE_KEY, next ? 'collapsed' : 'expanded');
    } catch {
      /* not remembered in private mode */
    }
  }

  $effect(() => {
    if (!collapsible || !showSidebar) return;
    return registerHotkey('mod+b', () => setCollapsed(!effCollapsed), {
      label: 'Toggle sidebar',
      group: 'View',
      inInput: true
    });
  });

  const openSearch = () => {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('kronos:command'));
  };

  $effect(() => {
    initKronosTheme({ cookieDomain, preferredTheme });
  });

  const railItems = $derived<RailItem[]>(
    apps.map((app) => ({
      id: app.id,
      icon: app.icon,
      label: app.name,
      href: app.href,
      active: app.id === appId,
      alert: app.alert,
      external: app.external
    }))
  );

  const mergedCommands = $derived<CommandGroup[]>([
    ...commandGroups,
    ...(apps.length > 0
      ? [
          {
            title: 'Applications',
            items: apps.map((app) => ({
              label: `Open ${app.name}`,
              hint: app.description,
              onRun: () => {
                if (typeof window !== 'undefined') {
                  window.location.href = app.href;
                }
              }
            }))
          }
        ]
      : []),
    ...(showSidebar && collapsible
      ? [
          {
            title: 'View',
            items: [
              {
                label: collapsed ? 'Expand sidebar' : 'Collapse sidebar',
                shortcut: 'mod+b',
                onRun: () => setCollapsed(!collapsed)
              }
            ]
          }
        ]
      : []),
    {
      title: 'Theme',
      items: KRONOS_THEMES.map((t) => ({
        label: `Theme: ${t.name}`,
        hint: t.id === getKronosTheme() ? 'active' : t.note,
        onRun: () => setKronosTheme(t.id, cookieDomain)
      }))
    }
  ]);

  const isDark = $derived(isDarkTheme(getKronosTheme()));

  const shellClass = $derived(
    [
      'u-app',
      !showRail ? 'no-rail' : '',
      !showSidebar ? 'no-sidebar' : '',
      !showStatusLine ? 'no-status' : '',
      showSidebar && effCollapsed ? 'is-sb-collapsed' : '',
      showSidebar && narrow && overlayOpen ? 'is-sb-overlay' : ''
    ]
      .filter(Boolean)
      .join(' ')
  );

  /** Index of the page crumb (the last one that is not a switcher). */
  const currentIdx = $derived.by(() => {
    for (let i = crumbs.length - 1; i >= 0; i--) if (!crumbs[i]!.switcher) return i;
    return -1;
  });
</script>

<svelte:window
  onkeydown={(e) => {
    if (overlayOpen && e.key === 'Escape') overlayOpen = false;
  }}
/>

<div
  class={[shellClass, showTopbar ? '' : 'no-topbar'].filter(Boolean).join(' ')}
  onclickcapture={(e) => {
    if (!overlayOpen) return;
    const t = e.target as HTMLElement;
    // Following a link, or clicking outside the floating sidebar, closes it.
    if (t.closest('.u-sidebar a[href]') || !t.closest('.u-sidebar')) overlayOpen = false;
  }}
>
  {#if showRail}
    <IconRail items={railItems}>
      {#snippet logo()}
        {#if logo}
          {@render logo()}
        {:else}
          <KronosLogo label={appName} />
        {/if}
      {/snippet}

      {#snippet footer()}
        {#if settingsHref}
          <Tooltip label="Settings" side="right">
            <a href={settingsHref} class="u-rail-item" aria-label="Settings">
              <Icon name="settings" />
            </a>
          </Tooltip>
        {/if}
      {/snippet}
    </IconRail>
  {/if}

  {#if showSidebar}
    <Sidebar label={appName} collapsed={effCollapsed} onexpand={() => setCollapsed(false)}>
      {#snippet header()}
        <div class="u-sidebar-brand">
          {#if switcherItems || onSwitcherClick}
            {#if !showRail}
              <a class="u-sidebar-logo" href={homeHref} aria-label="{appName} home">
                {#if logo}{@render logo()}{:else}<KronosLogo size={24} label={appName} />{/if}
              </a>
            {/if}
            <WorkspaceSwitcher
              name={appName}
              sub={appSub}
              items={switcherItems}
              current={switcherCurrent}
              onselect={(id) => onSwitch?.(id)}
              onclick={onSwitcherClick}
            />
          {:else}
            <!--
              The brand box opens downwards in place: the panel is part of the sidebar head and
              pushes the navigation down, instead of a menu floating over it.
            -->
            <div class="u-brand-menu" class:is-open={brandOpen} bind:this={brandEl}>
              <button
                type="button"
                class="u-brand-box"
                aria-haspopup="true"
                aria-expanded={brandOpen}
                aria-controls="u-brand-panel"
                aria-label="{appName} menu"
                onclick={() => (brandOpen = !brandOpen)}
              >
                {#if !showRail}<span class="u-brand-logo">{#if logo}{@render logo()}{:else}<KronosLogo size={26} label={appName} />{/if}</span>{/if}
                <span class="u-brand-text">
                  <span class="u-brand-name">{appName}</span>
                  {#if appSub}<span class="u-brand-sub">{appSub}</span>{/if}
                </span>
                <Icon name="chevron-down" size={14} class="u-brand-caret" />
              </button>
              {#if brandOpen}
                <div id="u-brand-panel" class="u-brand-panel" transition:slide={{ duration: reducedMotion() ? 0 : 200, easing: cubicOut }}>
                  <a class="u-brand-row" href={homeHref} onclick={() => (brandOpen = false)}>
                    <Icon name="home" size={16} /><span>{appName} home</span>
                  </a>
                  {#each brandLinks as l (l.label)}
                    {#if l.href}
                      <a class="u-brand-row" href={l.href} onclick={() => { brandOpen = false; l.onclick?.(); }}>
                        <Icon name={l.icon ?? 'arrow-right'} size={16} /><span>{l.label}</span>
                      </a>
                    {:else}
                      <button type="button" class="u-brand-row" onclick={() => { brandOpen = false; l.onclick?.(); }}>
                        <Icon name={l.icon ?? 'arrow-right'} size={16} /><span>{l.label}</span>
                      </button>
                    {/if}
                  {/each}
                  {#if settingsHref}
                    <a class="u-brand-row" href={settingsHref} onclick={() => (brandOpen = false)}>
                      <Icon name="settings" size={16} /><span>Settings</span>
                    </a>
                  {/if}
                  <button type="button" class="u-brand-row" onclick={() => { brandOpen = false; shortcutsOpen = true; }}>
                    <Icon name="command" size={16} /><span>Keyboard shortcuts</span><kbd class="u-brand-kbd">?</kbd>
                  </button>
                  {#if otherApps.length}
                    <p class="u-brand-heading">Other apps</p>
                    {#each otherApps as a (a.id)}
                      <a
                        class="u-brand-row"
                        href={a.href}
                        target={a.external ? '_blank' : undefined}
                        rel={a.external ? 'noreferrer' : undefined}
                        onclick={() => (brandOpen = false)}
                      >
                        <Icon name={a.icon} size={16} />
                        <span class="u-brand-row-text"><span>{a.name}</span>{#if a.description}<small>{a.description}</small>{/if}</span>
                      </a>
                    {/each}
                  {/if}
                </div>
              {/if}
            </div>
          {/if}
        </div>
      {/snippet}

      <div class="u-quicksearch-wrap">
        <Tooltip label={effCollapsed ? 'Quick search' : undefined} shortcut={effCollapsed ? 'mod+k' : undefined} side="right" block>
          <button type="button" class="u-quicksearch" aria-label="Quick search" onclick={openSearch}>
            <span class="u-quicksearch-inner">
              <Icon name="search" />
              <span class="u-quicksearch-text">Quick search...</span>
              <kbd class="u-quicksearch-kbd"><span>{isMac ? '⌘' : 'Ctrl'}</span>&nbsp;K</kbd>
            </span>
          </button>
        </Tooltip>
      </div>

      {#each navGroups as group, gi (group.id ?? group.title ?? gi)}
        <NavGroup title={group.title}>
          {#each group.items as item (item.id ?? item.href ?? item.label)}
            <NavItem
              id={item.id}
              href={item.href}
              active={item.active}
              count={item.count}
              shortcut={item.shortcut}
              label={item.label}
              badge={item.badge}
              icon={item.icon}
              sub={item.sub}
              items={item.children}
              open={item.open}
              onclick={item.onClick}
            />
          {/each}
        </NavGroup>
      {/each}

      {#snippet footer()}
        {#if !showTopbar}
          <!-- Notifications as one stack above the account: the newest at the bottom, older ones
               above it fading out. The toggle opens the whole history. Without a topbar the app's
               status snippet is not shown: anything worth saying there is a notification. -->
          <section class={['u-notes', notesOpen ? 'is-open' : ''].filter(Boolean).join(' ')} aria-label="Notifications">
            {#if notesList.length > NOTES_SHOWN || notesOpen}
              <button type="button" class="u-notes-toggle" aria-expanded={notesOpen} onclick={toggleNotes}>
                <span>{notesOpen ? 'Show fewer' : `All notifications (${notesList.length})`}</span>
                {#if !notesOpen && notesUnread}<span class="u-notes-count">{notesUnread} new</span>{/if}
                <Icon name={notesOpen ? 'chevron-down' : 'chevron-up'} size={14} />
              </button>
            {/if}
            {#if notesList.length}
              <ol class={['u-notes-list', !notesOpen && notesList.length > 1 ? 'is-faded' : ''].filter(Boolean).join(' ')} use:stickBottom={notesOpen}>
                {#each notesOpen ? notesList : notesList.slice(-NOTES_SHOWN) as n (n.key)}
                  <li
                    class={['u-note', n.read ? '' : 'is-new', n.tone ? `is-${n.tone}` : ''].filter(Boolean).join(' ')}
                    transition:slide={{ duration: reducedMotion() ? 0 : 320, easing: cubicInOut }}
                  >
                    <button type="button" class="u-note-main" onclick={() => openNote(n)} disabled={!n.href}>
                      <span class="u-note-title">{n.title}</span>
                      {#if n.detail}<span class="u-note-detail">{n.detail}</span>{/if}
                      <span class="u-note-time">{ago(n.time)}</span>
                    </button>
                    <button type="button" class="u-note-x" aria-label="Remove “{n.title}”" onclick={() => removeNote(n)}><Icon name="x" size={12} /></button>
                  </li>
                {/each}
              </ol>
              {#if notesOpen}
                <div class="u-notes-foot" transition:fade={{ duration: reducedMotion() ? 0 : 200, easing: cubicOut }}>
                  {#if notificationsHref}<a href={notificationsHref} class="u-notes-link">Open notification page</a>{/if}
                  <button type="button" class="u-notes-link" onclick={clearNotes}>Clear all</button>
                </div>
              {/if}
            {/if}
          </section>
        {/if}
        <div class="u-sidebar-foot-row">
          {#if sidebarFooter}
            <div class="u-sidebar-foot-extra">{@render sidebarFooter()}</div>
          {:else if principal && (accountPlacement === 'sidebar' || !showTopbar)}
            <AccountPanel
              name={principal.displayName ?? principal.username}
              sub={principal.displayName ? principal.username : principal.groups[0]}
              email={principal.email}
              collapsed={effCollapsed}
              items={accountItems}
              onfold={collapsible ? () => setCollapsed(!effCollapsed) : undefined}
            />
          {/if}
          {#if collapsible && (sidebarFooter || !principal || !(accountPlacement === 'sidebar' || !showTopbar))}
            <Tooltip label={effCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} shortcut="mod+b" side="right">
              <button
                type="button"
                class="u-sidebar-trigger"
                aria-label={effCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!effCollapsed}
                onclick={() => setCollapsed(!effCollapsed)}
              >
                <Icon name="panel-left" size={16} />
              </button>
            </Tooltip>
          {/if}
        </div>
      {/snippet}
    </Sidebar>
  {/if}

  <a class="u-skip" href="#main-content">Skip to content</a>
  <main class="u-main" id="main-content" tabindex="-1">
    {#if showTopbar}
    <header class="u-topbar">
      <nav class="u-topbar-crumbs" aria-label="Breadcrumb">
          {#each crumbs as crumb, i (i)}
            {#if i > 0}
              <span class="u-topbar-sep" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M10.75 8.75L14.25 12L10.75 15.25" />
                </svg>
              </span>
            {/if}
            {#if crumb.switcher && crumb.items}
              <WorkspaceSwitcher
                variant="crumb"
                name={crumb.label}
                items={crumb.items}
                current={crumb.current}
                onselect={(id) => crumb.onselect?.(id)}
                class="u-topbar-env"
              />
            {:else if crumb.switcher}
              <button type="button" class="u-topbar-env-btn" onclick={crumb.onclick}>
                {#if crumb.icon}<Icon name={crumb.icon} size={14} />{/if}
                <span class="u-topbar-env-label">{crumb.label}</span>
                <Icon name="chevrons-up-down" class="u-topbar-env-caret" />
              </button>
            {:else if i === currentIdx}
              <span class="u-topbar-crumb is-current" aria-current="page">
                {#if crumb.icon}<Icon name={crumb.icon} />{/if}<span class="u-topbar-crumb-label">{crumb.label}</span>
              </span>
            {:else if crumb.href}
              <a class="u-topbar-crumb" href={crumb.href}>
                {#if crumb.icon}<Icon name={crumb.icon} />{/if}<span class="u-topbar-crumb-label">{crumb.label}</span>
              </a>
            {:else if crumb.onclick}
              <button type="button" class="u-topbar-crumb" onclick={crumb.onclick}>
                {#if crumb.icon}<Icon name={crumb.icon} />{/if}<span class="u-topbar-crumb-label">{crumb.label}</span>
              </button>
            {:else}
              <span class="u-topbar-crumb">
                {#if crumb.icon}<Icon name={crumb.icon} />{/if}<span class="u-topbar-crumb-label">{crumb.label}</span>
              </span>
            {/if}
          {/each}
        </nav>
        <div class="u-topbar-actions">
          {#if topbar}{@render topbar()}{/if}
          {#each topbarLinks as link (link.label)}
            {#snippet linkBody()}
              {#if link.icon}
                <span class="u-topbar-link-icon">
                  <Icon name={link.icon} />
                  {#if link.dot}<span class="u-topbar-link-dot" aria-hidden="true"></span>{/if}
                </span>
              {/if}
              {#if !link.iconOnly}<span>{link.label}</span>{/if}
            {/snippet}
            <Tooltip label={link.iconOnly ? link.label : undefined} side="bottom">
              {#if link.href}
                <a
                  class={['u-topbar-link', link.iconOnly ? 'is-icon' : ''].filter(Boolean).join(' ')}
                  href={link.href}
                  aria-label={link.iconOnly ? link.label : undefined}
                  target={link.external ? '_blank' : undefined}
                  rel={link.external ? 'noreferrer' : undefined}
                >
                  {@render linkBody()}
                </a>
              {:else}
                <button
                  type="button"
                  class={['u-topbar-link', link.iconOnly ? 'is-icon' : ''].filter(Boolean).join(' ')}
                  aria-label={link.iconOnly ? link.label : undefined}
                  onclick={link.onclick}
                >
                  {@render linkBody()}
                </button>
              {/if}
            </Tooltip>
          {/each}
          <Tooltip label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} side="bottom">
            <button
              type="button"
              class="u-topbar-link is-icon"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              onclick={() => toggleLightDark(cookieDomain)}
            >
              <Icon name={isDark ? 'sun' : 'moon'} size={16} />
            </button>
          </Tooltip>
          {#if notifications}
            <NotificationCenter
              items={notifications}
              onread={onNotificationsRead}
              onunread={onNotificationsUnread}
              ondismiss={onNotificationsDismiss}
              href={notificationsHref}
              settingsHref={notificationsSettingsHref}
              onnavigate={follow}
            />
          {/if}
          {#if principal && accountPlacement === 'topbar'}
            <AccountPanel
              placement="topbar"
              name={principal.displayName ?? principal.username}
              sub={principal.displayName ? principal.username : principal.groups[0]}
              email={principal.email}
              items={accountItems}
            />
          {/if}
        </div>
      </header>
    {/if}
      <div class="u-main-row">
        {#if children}
          {@render children()}
        {/if}
      </div>
  </main>

  {#if showStatusLine}
    <StatusLine session={appId} left={statusLeft} right={statusRight} />
  {/if}
  <CommandMenu groups={mergedCommands} />
  <ShortcutHelp bind:open={shortcutsOpen} />
  <ToastViewport />
</div>
