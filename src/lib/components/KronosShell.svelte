<script lang="ts">
  import type { Snippet } from 'svelte';
  import { KRONOS_THEMES, getKronosTheme, initKronosTheme, setKronosTheme } from '../platform/theme.svelte.js';
  import type {
    AelytudAppEntry,
    AelytudPrincipal,
    CommandGroup,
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
  import UserRow from './UserRow.svelte';
  import WorkspaceSwitcher from './WorkspaceSwitcher.svelte';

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
    showSidebar?: boolean;
    showRail?: boolean;
    cookieDomain?: string;
    preferredTheme?: string | null;
    onUserClick?: () => void;
    onSwitcherClick?: () => void;
    logo?: Snippet;
    sidebarFooter?: Snippet;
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
    showSidebar = true,
    showRail = true,
    cookieDomain,
    preferredTheme = null,
    onUserClick,
    onSwitcherClick,
    logo,
    sidebarFooter,
    children
  }: Props = $props();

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
    {
      title: 'Theme',
      items: KRONOS_THEMES.map((t) => ({
        label: `Theme: ${t.name}`,
        hint: t.id === getKronosTheme() ? 'active' : t.note,
        onRun: () => setKronosTheme(t.id, cookieDomain)
      }))
    }
  ]);

  const shellClass = $derived(
    ['u-app', !showRail ? 'no-rail' : '', !showSidebar ? 'no-sidebar' : ''].filter(Boolean).join(' ')
  );
</script>

<div class={shellClass}>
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
    <Sidebar label={appName}>
      {#snippet header()}
        <WorkspaceSwitcher
          name={appName}
          sub={appSub}
          onclick={onSwitcherClick ??
            (() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new Event('kronos:command'));
              }
            })}
        />
      {/snippet}

      {#each navGroups as group}
        <NavGroup title={group.title}>
          {#each group.items as item}
            <NavItem
              href={item.href}
              active={item.active}
              count={item.count}
              shortcut={item.shortcut}
              label={item.label}
              onclick={item.onClick}
            >
              {item.label}
            </NavItem>
          {/each}
        </NavGroup>
      {/each}

      {#snippet footer()}
        {#if sidebarFooter}
          {@render sidebarFooter()}
        {:else if principal}
          <UserRow name={principal.username} email={principal.email} onclick={onUserClick} />
        {/if}
      {/snippet}
    </Sidebar>
  {/if}

  <main class="u-main">
    {#if children}
      {@render children()}
    {/if}
  </main>

  <StatusLine session={appId} left={statusLeft} right={statusRight} />
  <CommandMenu groups={mergedCommands} />
  <ShortcutHelp />
  <ToastViewport />
</div>
