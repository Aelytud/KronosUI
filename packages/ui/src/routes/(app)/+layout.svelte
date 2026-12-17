<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { goto, onNavigate } from '$app/navigation';
  import { navigating, page } from '$app/state';
  import {
    AsciiSpinner,
    NavProgress,
    Status,
    KronosShell,
    pageTransition,
    registerHotkey,
    type AelytudAppEntry,
    type CommandGroup,
    type NotificationItem,
    type NavGroupDef,
    type ShellCrumb,
    type StatusLineSegment
  } from '$lib';
  import { AREAS, areaOf } from '../../demo/nav.js';
  import { api, db, savePrefs } from '../../demo/store.svelte.js';
  import { clock } from '../../demo/format.js';
  import { account } from '../../demo/account.svelte.js';
  import { recents } from '../../demo/recents.svelte.js';

  let { children }: { children: Snippet } = $props();

  onNavigate(pageTransition);


  let now = $state(Date.now());

  $effect(() => {
    const t = setInterval(() => (now = Date.now()), 15_000);
    return () => clearInterval(t);
  });

  const path = $derived(page.url.pathname);
  const area = $derived(areaOf(path) ?? AREAS[0]!);

  // Badges in the rail: an area needs attention when something in it is unhealthy.
  const attention = $derived<Record<string, boolean>>({
    network: db.offlineDevices.length > 0,
    compute: db.unhealthyHosts.length > 0,
    observe: db.firing.length > 0
  });

  const apps = $derived<AelytudAppEntry[]>(
    AREAS.map((a) => ({
      id: a.id,
      name: a.name,
      href: a.href,
      icon: a.icon,
      alert: attention[a.id] ?? false
    }))
  );

  const counts = $derived<Record<string, number | undefined>>({
    '/network': db.siteDevices.length,
    '/network/clients': db.siteClients.length,
    '/compute': db.siteHosts.length,
    '/observe': db.firing.length || undefined
  });

  // Cloudflare style: a short top level (home, recents), then sections whose
  // areas fold open like dropdowns; small areas stay flat.
  const isActive = (href: string) => (href === '/' ? path === '/' : path === href);
  const areaById = (id: string) => AREAS.find((a) => a.id === id)!;
  const pageItem = (p: (typeof AREAS)[number]['pages'][number], withIcon = false) => ({
    label: p.label,
    href: p.href,
    icon: withIcon ? p.icon : undefined,
    active: isActive(p.href),
    count: db.ready ? counts[p.href] : undefined,
    shortcut: p.shortcut,
    badge: p.href === '/network/topology' ? 'Beta' : p.href === '/edge/security' ? 'New' : undefined
  });
  const areaGroup = (id: string) => {
    const a = areaById(id);
    return { id: `area-${a.id}`, label: a.name, icon: a.icon, children: a.pages.map((p) => pageItem(p)) };
  };
  const navGroups = $derived<NavGroupDef[]>([
    {
      items: [
        { label: 'Overview', href: '/', icon: 'home', active: isActive('/'), shortcut: 'g o' },
        ...(recents.list.length
          ? [
              {
                id: 'recents',
                label: 'Recents',
                icon: 'clock' as const,
                children: recents.list.map((r) => ({ id: `recent:${r.href}`, label: r.label, href: r.href, sub: r.sub, active: false }))
              }
            ]
          : [])
      ]
    },
    { title: 'Infrastructure', items: [areaGroup('network'), areaGroup('compute')] },
    {
      title: 'Edge',
      items: [
        pageItem(areaById('edge').pages[0]!, true),
        // Everything that belongs to one zone folds under it.
        { id: 'area-zone', label: db.zoneId, icon: 'globe', children: areaById('edge').pages.slice(1).map((p) => pageItem(p)) }
      ]
    },
    { title: 'Observe', items: areaById('observe').pages.map((p) => pageItem(p, true)) }
  ]);

  // Account and Settings live in the account panel now; keep their hotkeys.
  $effect(() => {
    const offs = [
      registerHotkey('g u', () => void goto('/account'), { label: 'Account', group: 'Go to' }),
      registerHotkey('g s', () => void goto('/settings'), { label: 'Settings', group: 'Go to' })
    ];
    return () => offs.forEach((off) => off());
  });

  // Remember where the user has been, for "Recents".
  $effect(() => {
    const hit = AREAS.flatMap((a) => a.pages.map((p) => ({ a, p }))).find((x) => x.p.href === path);
    if (!hit || hit.p.href === '/') return;
    const label = hit.p.label;
    const sub = `${db.siteId} / ${hit.a.name}`;
    untrack(() => recents.visit({ href: hit.p.href, label, sub }));
  });

  const switcherItems = $derived(
    db.sites.map((s) => ({
      id: s.id,
      label: s.name,
      sub: s.location
    }))
  );

  const page_ = $derived(AREAS.flatMap((a) => a.pages.map((p) => ({ a, p }))).find((x) => x.p.href === path));
  const crumbs = $derived<ShellCrumb[]>([
    {
      label: db.site?.name ?? db.siteId,
      switcher: true,
      items: switcherItems,
      current: db.siteId,
      onselect: switchSite
    },
    ...(path === '/settings'
      ? [{ label: 'Settings' }]
      : path === '/account'
        ? [{ label: 'Account' }]
        : page_ && page_.a.id !== 'overview'
          ? [{ label: page_.a.name, href: page_.a.href, icon: page_.a.icon }, { label: page_.p.label }]
          : [{ label: 'Overview' }])
  ]);

  function switchSite(id: string): void {
    db.siteId = id as typeof db.siteId;
    savePrefs();
  }

  const commandGroups = $derived<CommandGroup[]>([
    {
      title: 'Go to',
      items: AREAS.flatMap((a) =>
        a.pages.map((p) => ({
          label: a.id === 'overview' ? p.label : `${a.name}: ${p.label}`,
          shortcut: p.shortcut,
          onRun: () => void goto(p.href)
        }))
      ).concat([
        { label: 'Account', shortcut: 'g u', onRun: () => void goto('/account') },
        { label: 'Settings', shortcut: 'g s', onRun: () => void goto('/settings') },
        { label: 'Sign out', shortcut: '', onRun: () => void goto('/login?signedout=1') }
      ])
    },
    {
      title: 'Hosts',
      items: db.siteHosts.map((h) => ({
        label: h.name,
        hint: `${h.ip} · ${h.state.toLowerCase()}`,
        onRun: () => void goto(`/compute?host=${h.id}`)
      }))
    },
    {
      title: 'Devices',
      items: db.siteDevices.map((d) => ({
        label: d.name,
        hint: `${d.model} · ${d.state}`,
        onRun: () => void goto(`/network?device=${d.id}`)
      }))
    },
    {
      title: 'Site',
      items: db.sites
        .filter((s) => s.id !== db.siteId)
        .map((s) => ({ label: `Switch to ${s.name}`, hint: s.location, onRun: () => switchSite(s.id) }))
        .concat([
          {
            label: db.settings.liveTicks ? 'Pause live updates' : 'Resume live updates',
            hint: 'mock backend',
            onRun: () => void api.settings({ liveTicks: !db.settings.liveTicks })
          }
        ])
    }
  ]);

  // Notifications: alert transitions, firmware and sign-ins, newest first.
  const READ_KEY = 'kronos-demo-read';
  let readIds = $state<string[]>(typeof localStorage === 'undefined' ? [] : JSON.parse(localStorage.getItem(READ_KEY) ?? '[]'));
  $effect(() => localStorage.setItem(READ_KEY, JSON.stringify(readIds.slice(-200))));
  const GONE_KEY = 'kronos-demo-dismissed';
  let goneIds = $state<string[]>(typeof localStorage === 'undefined' ? [] : JSON.parse(localStorage.getItem(GONE_KEY) ?? '[]'));
  $effect(() => localStorage.setItem(GONE_KEY, JSON.stringify(goneIds.slice(-200))));
  const notifications = $derived.by<NotificationItem[]>(() => {
    const out: NotificationItem[] = [];
    for (const a of db.siteAlerts) {
      for (const h of a.history.slice(-2)) {
        if (h.to !== 'firing' && h.to !== 'normal') continue;
        out.push({
          id: `${a.id}@${h.time}`,
          title: a.name,
          status: h.to === 'firing' ? 'Firing' : 'Resolved',
          detail: [a.value, db.siteId].filter(Boolean).join(' · '),
          time: Date.parse(h.time),
          tone: h.to === 'normal' ? 'success' : a.severity === 'critical' ? 'danger' : a.severity === 'warning' ? 'warning' : 'info',
          href: `/observe?rule=${a.id}`
        });
      }
    }
    const outdated = db.siteDevices.filter((d) => d.firmware !== d.firmwareLatest);
    if (outdated.length) {
      out.push({ id: `fw:${outdated.map((d) => d.id).join(',')}`, title: `Firmware update for ${outdated.length === 1 ? outdated[0]!.name : `${outdated.length} devices`}`, detail: `${outdated[0]!.firmwareLatest} is available`, time: now - 3 * 3600_000, tone: 'info', href: '/network' });
    }
    for (const s of account.signIns.filter((x) => !x.ok).slice(0, 2)) {
      out.push({ id: `signin:${s.time}`, title: 'Blocked sign-in to your account', detail: `${s.client} · ${s.location}`, time: s.time, tone: 'warning', href: '/account?tab=sessions' });
    }
    return out
      .filter((n) => n.time <= now && !goneIds.includes(n.id))
      .sort((a, b) => b.time - a.time)
      .slice(0, 20)
      .map((n) => ({ ...n, read: readIds.includes(n.id) }));
  });

  const statusLeft = $derived<StatusLineSegment[]>(
    AREAS.map((a, i) => ({
      text: `${i + 1}:${a.id}`,
      active: a.id === area.id,
      href: a.href
    }))
  );

  const statusRight = $derived<StatusLineSegment[]>([
    db.firing.length > 0
      ? { text: `${db.firing.length} firing`, tone: 'danger', href: '/observe' }
      : { text: 'no alerts', tone: 'success', href: '/observe' },
    db.conn === 'live'
      ? { text: db.settings.liveTicks ? 'live' : 'paused', pulse: db.settings.liveTicks }
      : { text: db.conn === 'offline' ? 'disconnected' : 'connecting', tone: 'warning' },
    { text: db.siteId },
    { text: clock(now) }
  ]);
</script>

<KronosShell
  appId={area.id}
  appName={db.site?.name ?? db.siteId}
  {apps}
  {navGroups}
  {commandGroups}
  principal={{ uid: 'uid-elia', username: account.profile.username, displayName: account.profile.displayName, email: account.profile.email, groups: ['admins'], isAdmin: true }}
  settingsHref="/settings"
  {switcherItems}
  switcherCurrent={db.siteId}
  onSwitch={switchSite}
  onUserClick={() => void goto('/account')}
  onSignOut={() => void goto('/login?signedout=1')}
  {notifications}
  onNotificationsRead={(ids) => (readIds = [...new Set([...readIds, ...ids])])}
  onNotificationsUnread={(id) => (readIds = readIds.filter((r) => r !== id))}
  onNotificationsDismiss={(ids) => (goneIds = [...new Set([...goneIds, ...ids])])}
  notificationsSettingsHref="/settings"
  notificationsHref="/observe"
  {statusLeft}
  {statusRight}
  showRail={false}
  showStatusLine={false}
  {crumbs}
>
  {#snippet topbar()}
    {#if db.conn !== 'live'}
      <span class="tb-item">
        {#if db.conn === 'offline'}<Status tone="warning">Disconnected</Status>{:else}<span class="tb-conn"><AsciiSpinner label="Connecting" /></span>{/if}
      </span>
    {/if}
  {/snippet}
  {@render children()}
</KronosShell>
<NavProgress active={Boolean(navigating.to)} />


<style>
  .tb-conn :global(.u-aspin-glyph) {
    color: var(--warning);
  }
  .tb-item {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    height: 30px;
    padding: 0 var(--space-2);
    border-radius: 6px;
    font-size: 13px;
    color: var(--ink-muted);
    text-decoration: none;
  }
</style>
