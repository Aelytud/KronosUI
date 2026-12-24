<script lang="ts">
  import { flip } from 'svelte/animate';
  import { fade, fly } from 'svelte/transition';
  import {
    AppTile,
    AsciiField,
    Avatar,
    Icon,
    KronosLogo,
    Segmented,
    ToastViewport,
    Tooltip,
    pushToast,
    reducedMotion,
    registerHotkey,
    type IconName,
    type RailIconName
  } from '$lib';
  import { account } from '../../demo/account.svelte.js';

  /*
   * The page people land on after signing in: every app they may open,
   * findable by typing. Favourites and recently opened apps come first.
   */

  interface App {
    id: string;
    name: string;
    description: string;
    group: string;
    href: string;
    icon?: IconName | RailIconName;
    hue?: number;
    status?: 'up' | 'degraded' | 'down';
    external?: boolean;
  }

  const APPS: App[] = [
    { id: 'kronos', name: 'Kronos', description: 'Hosts, network, edge and alerts for every site', group: 'Infrastructure', href: '/', icon: 'grid', hue: 222 },
    { id: 'proxmox', name: 'Proxmox VE', description: 'Hypervisor for pve-01 and pve-02', group: 'Infrastructure', href: 'https://pve.unyct.com', hue: 24, external: true },
    { id: 'grafana', name: 'Grafana', description: 'Dashboards, metrics and on-call', group: 'Infrastructure', href: 'https://grafana.unyct.com', hue: 30, external: true },
    { id: 'portainer', name: 'Portainer', description: 'Containers on the docker hosts', group: 'Infrastructure', href: 'https://portainer.unyct.com', hue: 200, external: true },
    { id: 'unifi', name: 'UniFi Network', description: 'Switches, access points and clients', group: 'Infrastructure', href: 'https://unifi.unyct.com', hue: 210, external: true },
    { id: 'kuma', name: 'Uptime Kuma', description: 'Status checks for public endpoints', group: 'Infrastructure', href: 'https://status.unyct.com', hue: 150, external: true, status: 'degraded' },
    { id: 'ha', name: 'Home Assistant', description: 'Lights, climate and sensors at home', group: 'Home', href: '/apps/home', icon: 'home', hue: 198 },
    { id: 'jellyfin', name: 'Jellyfin', description: 'Films, shows and music', group: 'Media', href: 'https://media.unyct.com', hue: 280, external: true },
    { id: 'immich', name: 'Immich', description: 'Photo backup from every phone', group: 'Media', href: 'https://photos.unyct.com', hue: 330, external: true },
    { id: 'nextcloud', name: 'Nextcloud', description: 'Files, calendar and contacts', group: 'Productivity', href: 'https://cloud.unyct.com', hue: 205, external: true },
    { id: 'paperless', name: 'Paperless', description: 'Scanned letters, searchable', group: 'Productivity', href: 'https://docs.unyct.com', hue: 140, external: true },
    { id: 'gitea', name: 'Gitea', description: 'Git hosting and CI for side projects', group: 'Productivity', href: 'https://git.unyct.com', hue: 100, external: true },
    { id: 'kasm', name: 'Workspaces', description: 'Browsers and desktops, streamed', group: 'Productivity', href: '/apps/workspaces', icon: 'monitor', hue: 250 },
    { id: 'panel', name: 'Game servers', description: 'Minecraft, Valheim and friends', group: 'Play', href: '/apps/servers', icon: 'play', hue: 12 },
    { id: 'vault', name: 'Vaultwarden', description: 'Passwords and passkeys', group: 'Security', href: 'https://vault.unyct.com', icon: 'lock', hue: 215, external: true },
    { id: 'authentik', name: 'Authentik', description: 'Your account, MFA and sessions', group: 'Security', href: '/account', icon: 'shield-check', hue: 18 },
    { id: 'adguard', name: 'AdGuard Home', description: 'DNS filtering for the house', group: 'Security', href: 'https://dns.unyct.com', hue: 160, external: true, status: 'down' }
  ];

  const dur = (ms: number) => (reducedMotion() ? 0 : ms);
  const STORE = 'kronos-demo-apps';
  function load(): { fav: string[]; recent: string[] } {
    try {
      return { fav: ['kronos', 'grafana', 'ha'], recent: [], ...JSON.parse(localStorage.getItem(STORE) ?? '{}') };
    } catch {
      return { fav: ['kronos', 'grafana', 'ha'], recent: [] };
    }
  }
  const saved = typeof localStorage === 'undefined' ? { fav: [], recent: [] } : load();
  let fav = $state<string[]>(saved.fav);
  let recent = $state<string[]>(saved.recent);
  $effect(() => {
    localStorage.setItem(STORE, JSON.stringify({ fav, recent }));
  });

  let query = $state('');
  let group = $state('all');
  let searchEl = $state<HTMLInputElement | null>(null);
  const groups = [...new Set(APPS.map((a) => a.group))];

  // Ranked fuzzy-ish match: name start beats word start beats anywhere, description last.
  function score(a: App, q: string): number {
    if (!q) return 1;
    const n = a.name.toLowerCase();
    if (n.startsWith(q)) return 4;
    if (n.split(/\s+/).some((w) => w.startsWith(q))) return 3;
    if (n.includes(q)) return 2;
    if (a.description.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)) return 1;
    return 0;
  }
  const q = $derived(query.trim().toLowerCase());
  const results = $derived(
    APPS.map((a) => ({ a, s: score(a, q) }))
      .filter((x) => x.s > 0 && (group === 'all' || x.a.group === group))
      .sort((x, y) => y.s - x.s || x.a.name.localeCompare(y.a.name))
      .map((x) => x.a)
  );
  const favApps = $derived(fav.map((id) => APPS.find((a) => a.id === id)).filter((a): a is App => Boolean(a)));
  const recentApps = $derived(
    recent
      .map((id) => APPS.find((a) => a.id === id))
      .filter((a): a is App => Boolean(a) && !fav.includes(a!.id))
      .slice(0, 4)
  );
  const byGroup = $derived(groups.map((g) => ({ g, apps: results.filter((a) => a.group === g) })).filter((x) => x.apps.length));
  const searching = $derived(q.length > 0);
  const issues = $derived(APPS.filter((a) => a.status && a.status !== 'up'));

  function open(a: App): void {
    recent = [a.id, ...recent.filter((r) => r !== a.id)].slice(0, 8);
  }
  function toggleFav(a: App, next: boolean): void {
    fav = next ? [...fav, a.id] : fav.filter((f) => f !== a.id);
    pushToast({ title: next ? `${a.name} pinned to favourites` : `${a.name} unpinned`, tone: next ? 'success' : undefined });
  }
  function metaOf(a: App): string | undefined {
    if (a.status === 'down') return 'Not reachable since 12 min';
    if (a.status === 'degraded') return 'Slow responses';
    return undefined;
  }

  $effect(() =>
    registerHotkey(
      '/',
      () => {
        searchEl?.focus();
        searchEl?.select();
      },
      { label: 'Search apps' }
    )
  );

  const greeting = (() => {
    const h = new Date().getHours();
    return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  })();
</script>

<svelte:head><title>Apps · unyct</title></svelte:head>

<div class="ap">
  <div class="ap-field" aria-hidden="true"><AsciiField pattern="contours" fade="bottom" animate opacity={0.22} /></div>

  <header class="ap-bar">
    <a href="/apps" class="ap-logo" aria-label="Apps home"><KronosLogo size={22} variant="wordmark" label="unyct" /></a>
    <span class="ap-spacer"></span>
    <Tooltip label="Your account">
      <a class="ap-me" href="/account">
        <Avatar name={account.profile.displayName} email={account.profile.email} size={28} />
        <span>{account.profile.displayName}</span>
      </a>
    </Tooltip>
  </header>

  <main class="ap-main">
    <section class="ap-hero" in:fly={{ y: 8, duration: dur(400) }}>
      <h1>{greeting}, {account.profile.displayName}</h1>
      <p>{APPS.length} apps you can open{issues.length ? ` · ${issues.length} with problems` : ''}</p>

      <label class="ap-search">
        <Icon name="search" size={18} />
        <input
          bind:this={searchEl}
          bind:value={query}
          placeholder="Search apps"
          aria-label="Search apps"
          autocomplete="off"
          spellcheck="false"
          onkeydown={(e) => {
            if (e.key === 'Enter' && results[0]) {
              open(results[0]);
              location.href = results[0].href;
            }
            if (e.key === 'Escape') query = '';
          }}
        />
        {#if query}
          <button type="button" class="ap-clear" aria-label="Clear search" onclick={() => (query = '')} transition:fade={{ duration: dur(120) }}>
            <Icon name="x" size={14} />
          </button>
        {:else}
          <kbd>/</kbd>
        {/if}
      </label>
      {#if searching}
        <p class="ap-hint" transition:fade={{ duration: dur(120) }}>
          {results.length ? `Enter opens ${results[0]!.name}` : 'No app matches'}
        </p>
      {/if}
    </section>

    {#if !searching}
      {#if favApps.length}
        <section class="ap-section">
          <h2><Icon name="star" size={14} /> Favourites</h2>
          <div class="u-app-grid is-lg">
            {#each favApps as a (a.id)}
              <div animate:flip={{ duration: dur(260) }} in:fly={{ y: 6, duration: dur(240) }}>
                <AppTile {...a} size="lg" favorite meta={metaOf(a)} onfavorite={(v) => toggleFav(a, v)} onclick={() => open(a)} />
              </div>
            {/each}
          </div>
        </section>
      {/if}
      {#if recentApps.length}
        <section class="ap-section">
          <h2><Icon name="clock" size={14} /> Recently opened</h2>
          <div class="u-app-grid">
            {#each recentApps as a (a.id)}
              <div animate:flip={{ duration: dur(260) }}>
                <AppTile {...a} description={a.group} favorite={false} onfavorite={(v) => toggleFav(a, v)} onclick={() => open(a)} />
              </div>
            {/each}
          </div>
        </section>
      {/if}
    {/if}

    <section class="ap-section">
      <div class="ap-groups">
        <h2>{searching ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'All apps'}</h2>
        <Segmented value={group} onchange={(v) => (group = v)} items={[{ value: 'all', label: 'All' }, ...groups.map((g) => ({ value: g, label: g }))]} />
      </div>
      {#if results.length === 0}
        <div class="ap-empty" in:fade={{ duration: dur(160) }}>
          <p>Nothing called “{query}”. Apps you are not allowed to open do not show up here.</p>
        </div>
      {:else if searching}
        <div class="u-app-grid">
          {#each results as a (a.id)}
            <div animate:flip={{ duration: dur(220) }} in:fade={{ duration: dur(140) }}>
              <AppTile {...a} favorite={fav.includes(a.id)} meta={metaOf(a)} onfavorite={(v) => toggleFav(a, v)} onclick={() => open(a)} />
            </div>
          {/each}
        </div>
      {:else}
        {#each byGroup as { g, apps } (g)}
          <div class="ap-group">
            <h3>{g}</h3>
            <div class="u-app-grid">
              {#each apps as a (a.id)}
                <AppTile {...a} favorite={fav.includes(a.id)} meta={metaOf(a)} disabled={a.status === 'down'} onfavorite={(v) => toggleFav(a, v)} onclick={() => open(a)} />
              {/each}
            </div>
          </div>
        {/each}
      {/if}
    </section>
  </main>

  <footer class="ap-foot">Signed in through Authentik as {account.profile.email} · <a href="/login?signedout=1">Sign out</a></footer>
</div>

<ToastViewport />

<style>
  .ap {
    position: relative;
    isolation: isolate;
    min-height: 100vh;
    background: var(--bg-000);
  }
  .ap-field {
    position: absolute;
    inset: 0 0 auto;
    height: 420px;
    z-index: -1;
    overflow: hidden;
  }
  .ap-bar {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: 64px;
    padding: 0 var(--space-6);
  }
  .ap-spacer {
    flex: 1;
  }
  .ap-logo {
    border-radius: var(--radius-md);
  }
  .ap-me {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-3) var(--space-1) var(--space-1);
    border-radius: 999px;
    color: var(--ink);
    font-size: 13px;
    font-weight: 500;
    text-decoration: none;
    transition: background-color var(--dur-1) var(--ease-out);
  }
  .ap-me:hover {
    background: var(--hover);
  }
  .ap-main {
    max-width: 1120px;
    margin: 0 auto;
    padding: var(--space-6) var(--space-6) calc(var(--space-8) * 2);
  }
  .ap-hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: var(--space-8) 0 var(--space-8);
  }
  .ap-hero h1 {
    margin: 0;
    font-size: 34px;
    line-height: 40px;
    font-weight: 600;
    letter-spacing: -0.03em;
  }
  .ap-hero > p {
    margin: var(--space-2) 0 0;
    font-size: 15px;
    color: var(--ink-muted);
  }
  .ap-search {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: min(560px, 100%);
    height: 52px;
    margin-top: var(--space-6);
    padding: 0 var(--space-4) 0 var(--space-5);
    border-radius: 14px;
    background: var(--bg-100);
    box-shadow: inset 0 0 0 1px var(--line-strong), 0 18px 40px -24px rgb(0 0 0 / 0.55);
    color: var(--ink-muted);
    transition: box-shadow var(--dur-2) var(--ease-out);
  }
  .ap-search:focus-within {
    box-shadow: inset 0 0 0 1px var(--control-border-active, var(--inverse)), 0 0 0 4px color-mix(in srgb, var(--inverse) 18%, transparent), 0 18px 40px -24px rgb(0 0 0 / 0.55);
  }
  .ap-search input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 16px;
  }
  .ap-search input::placeholder {
    color: var(--ink-subtle);
  }
  .ap-search kbd {
    display: grid;
    place-items: center;
    min-width: 22px;
    height: 22px;
    border-radius: 6px;
    box-shadow: inset 0 0 0 1px var(--line-strong);
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--ink-muted);
  }
  .ap-clear {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border: 0;
    border-radius: 7px;
    background: var(--bg-200);
    color: var(--ink-muted);
    cursor: pointer;
  }
  .ap-clear:hover {
    color: var(--ink);
  }
  .ap-hint {
    margin: var(--space-3) 0 0;
    font-size: 13px;
    color: var(--ink-muted);
  }
  .ap-section {
    margin-top: var(--space-8);
  }
  .ap-section h2 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0 0 var(--space-4);
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
  }
  .ap-section h2 :global(.u-icon) {
    color: var(--ink-muted);
  }
  .ap-groups {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--space-4);
  }
  .ap-groups h2 {
    margin: 0;
  }
  .ap-group + .ap-group {
    margin-top: var(--space-6);
  }
  .ap-group h3 {
    margin: 0 0 var(--space-3);
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.02em;
    color: var(--ink-muted);
  }
  .ap-empty {
    padding: var(--space-12) 0;
    text-align: center;
    color: var(--ink-muted);
  }
  .ap-foot {
    padding: 0 var(--space-6) var(--space-6);
    text-align: center;
    font-size: 12px;
    color: var(--ink-subtle);
  }
  .ap-foot a {
    color: var(--ink-muted);
  }
  @media (max-width: 760px) {
    .ap-groups {
      flex-direction: column;
      align-items: flex-start;
    }
  }
</style>
