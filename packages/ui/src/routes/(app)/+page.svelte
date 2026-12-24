<script lang="ts">
  import { fly, slide } from 'svelte/transition';
  import {
    AreaChart,
    BarChart,
    BarList,
    Button,
    ErrorState,
    Icon,
    ListSkeleton,
    PageHeader,
    Panel,
    Segmented,
    StatTile,
    Status,
    Table,
    TimeRangePicker,
    Timeline,
    reducedMotion,
    type TableColumn,
    type TimelineItem,
    type Tone
  } from '$lib';
  import { goto } from '$app/navigation';
  import { RANGE_OPTIONS } from '../../demo/ranges.js';
  import { api, db, query, request, savePrefs } from '../../demo/store.svelte.js';
  import { account } from '../../demo/account.svelte.js';
  import { ago, bucketLabel, clock, dateTime, rate } from '../../demo/format.js';
  import { alertTone, ALERT_WORD } from '../../demo/tones.js';
  import type { AlertRule, Client, MetricsResponse } from '../../demo/types.js';

  const dur = (ms: number) => (reducedMotion() ? 0 : ms);

  const m = query(
    () => `${db.siteId}/${db.range}`,
    () => request<MetricsResponse>('GET', `/api/metrics?site=${db.siteId}&range=${db.range}`)
  );

  const labels = $derived(m.data?.labels.map((l) => bucketLabel(l, db.range)) ?? []);
  const tip = (i: number) => (m.data ? dateTime(m.data.labels[i]!) : '');

  /* ---------------------------------------------------------------- Numbers */
  const liveSeries = $derived(db.wanLive.map((s) => s.rx));
  const wanSeries = $derived(m.data?.wan[0]?.data ?? []);
  const wanNow = $derived(db.wanLive.at(-1)?.rx ?? wanSeries.at(-1));
  const online = $derived(db.siteDevices.filter((d) => d.state === 'online').length);
  const running = $derived(db.siteHosts.filter((h) => h.state === 'Running').length);
  const avgCpu = $derived.by(() => {
    const on = db.siteHosts.filter((h) => h.state === 'Running' || h.state === 'Degraded');
    return on.length ? Math.round(on.reduce((a, h) => a + h.cpu, 0) / on.length) : 0;
  });
  const memUsed = $derived(db.siteHosts.reduce((a, h) => a + h.memUsed, 0));
  const memTotal = $derived(db.siteHosts.reduce((a, h) => a + h.memMax, 0));
  const reqSeries = $derived(m.data?.requests[0]?.data ?? []);
  const p95 = $derived(m.data?.latency[1]?.data ?? []);
  const errors30 = $derived(db.logs.filter((l) => l.level === 'error' && Date.parse(l.time) > db.now() - 30 * 60_000).length);

  /* ------------------------------------------------------- Greeting & time */
  const greeting = $derived.by(() => {
    const h = new Date(db.now()).getHours();
    return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  });

  /* ------------------------------------------------- What needs you, with a fix */
  interface Todo {
    id: string;
    tone: Tone | undefined;
    word: string;
    title: string;
    target: string;
    since: string;
    action?: { label: string; run: () => void };
    href: string;
  }
  let busy = $state<string[]>([]);
  function runOnce(id: string, fn: () => unknown): void {
    busy = [...busy, id];
    void Promise.resolve(fn()).finally(() => setTimeout(() => (busy = busy.filter((b) => b !== id)), 1200));
  }
  function fixFor(a: AlertRule): Todo['action'] {
    const host = db.siteHosts.find((h) => h.name === a.value);
    const dev = db.siteDevices.find((d) => d.name === a.value);
    if (a.id === 'host-down' && host) return { label: 'Start', run: () => api.host(host.id, 'start') };
    if (a.id === 'host-degraded' && host) return { label: 'Heal', run: () => api.host(host.id, 'heal') };
    if (a.id === 'device-offline' && dev) return { label: 'Power-cycle', run: () => api.device(dev.id, 'power-cycle') };
    if (a.id === 'firmware') {
      const outdated = db.siteDevices.filter((d) => d.firmware !== d.firmwareLatest && d.state === 'online');
      if (outdated.length) return { label: outdated.length === 1 ? 'Update' : `Update ${outdated.length}`, run: () => outdated.forEach((d) => void api.device(d.id, 'upgrade')) };
    }
    return undefined;
  }
  const todos = $derived<Todo[]>(
    db.siteAlerts
      .filter((a) => a.state === 'firing' || a.state === 'pending')
      .sort((a, b) => {
        const rank = { critical: 0, warning: 1, info: 2 };
        return a.state !== b.state ? (a.state === 'firing' ? -1 : 1) : rank[a.severity] - rank[b.severity];
      })
      .map((a) => ({
        id: a.id,
        tone: alertTone(a),
        word: ALERT_WORD[a.state],
        title: a.name,
        target: a.value ?? a.summary,
        since: ago(a.activeSince ?? a.lastEval, db.now()),
        action: fixFor(a),
        href: `/observe?rule=${a.id}`
      }))
  );
  let showAll = $state(false);
  const shown = $derived(showAll ? todos : todos.slice(0, 4));

  /* ---------------------------------------------------------- Main chart */
  type View = 'wan' | 'cpu' | 'requests';
  let view = $state<View>('wan');
  const reqBars = $derived.by(() => {
    if (reqSeries.length === 0) return [];
    const stride = Math.max(1, Math.ceil(reqSeries.length / 84));
    const out: { value: number; label?: string; tip?: string }[] = [];
    for (let i = 0; i < reqSeries.length; i += stride) {
      const s = reqSeries.slice(i, i + stride);
      out.push({ value: Math.round(s.reduce((a, b) => a + b, 0) / s.length), label: labels[i], tip: tip(i) });
    }
    return out;
  });

  /* ------------------------------------------------------------ Activity */
  const activity = $derived.by<TimelineItem[]>(() => {
    const items: { t: number; it: TimelineItem }[] = [];
    for (const a of db.siteAlerts) {
      for (const h of a.history.slice(-2)) {
        const t = Date.parse(h.time);
        items.push({
          t,
          it: {
            time: clock(t),
            title: h.to === 'firing' ? `${a.name} started firing` : h.to === 'normal' ? `${a.name} resolved` : `${a.name} is ${h.to}`,
            detail: a.value ?? a.folder,
            tone: h.to === 'firing' ? (a.severity === 'critical' ? 'danger' : a.severity === 'warning' ? 'warning' : 'info') : h.to === 'normal' ? 'success' : undefined
          }
        });
      }
    }
    for (const n of m.data?.annotations ?? []) {
      items.push({ t: n.at, it: { time: clock(n.at), title: n.label.startsWith('deploy') ? `Deployed ${n.label.replace('deploy ', '')}` : n.label, detail: 'Compute', tone: 'info' } });
    }
    for (const s of account.signIns.slice(0, 2)) {
      items.push({ t: s.time, it: { time: clock(s.time), title: s.ok ? `${account.profile.displayName} signed in` : 'Sign-in blocked', detail: `${s.client} · ${s.location}`, tone: s.ok ? undefined : 'warning' } });
    }
    return items
      .filter((x) => x.t <= db.now())
      .sort((a, b) => b.t - a.t)
      .slice(0, 7)
      .map((x) => x.it);
  });

  /* --------------------------------------------------------------- Lists */
  const topClients = $derived(
    db.siteClients
      .filter((c) => !c.blocked)
      .slice()
      .sort((a, b) => b.rxMbps + b.txMbps - (a.rxMbps + a.txMbps))
      .slice(0, 6)
  );
  const clientCols: TableColumn<Client>[] = [
    { key: 'name', label: 'Client' },
    { key: 'rxMbps', label: 'Down', num: true, text: (c) => rate(c.rxMbps) },
    { key: 'txMbps', label: 'Up', num: true, text: (c) => rate(c.txMbps) }
  ];
</script>

<div class="u-main-col">
  <PageHeader title="{greeting}, {account.profile.displayName}" loading={!db.ready}
    meta={[
      { value: db.site?.name ?? db.siteId, label: db.site?.location ?? '' },
      { value: clock(db.now()), label: account.profile.timezone }
    ]}
  >
    {#snippet actions()}
      <TimeRangePicker
        options={RANGE_OPTIONS}
        value={db.range}
        refresh={db.refresh}
        refreshing={m.refreshing}
        onchange={(v) => {
          db.range = v as typeof db.range;
          savePrefs();
        }}
        onrefreshchange={(s) => {
          db.refresh = s;
          savePrefs();
        }}
        onrefresh={m.reload}
      />
    {/snippet}
  </PageHeader>

  <div class="u-board">
    <!-- Needs you ---------------------------------------------------------- -->
    <section class={['hm-todo', db.ready && todos.length === 0 && 'is-calm'].filter(Boolean).join(' ')} aria-label="Needs attention">
      <header>
        {#if !db.ready}
          <span class="u-skel hm-todo-skel"></span>
        {:else if todos.length === 0}
          <span class="hm-todo-mark is-ok"><Icon name="check" size={16} /></span>
          <div>
            <h2>Everything on {db.siteId} is running</h2>
            <p>No alert is firing or pending. {running} hosts and {online} devices are up.</p>
          </div>
        {:else}
          <div>
            <h2>{todos.length} {todos.length === 1 ? 'thing needs' : 'things need'} you</h2>
            <p>Fix them from here, or open the rule for the details.</p>
          </div>
          <Button size="sm" variant="ghost" iconRight="arrow-right" onclick={() => void goto('/observe')}>All alerts</Button>
        {/if}
      </header>
      {#if !db.ready}
        <ListSkeleton rows={3} />
      {:else if todos.length}
        <ul>
          {#each shown as t (t.id)}
            <li transition:slide={{ duration: dur(200) }}>
              <Status tone={t.tone}>{t.word}</Status>
              <a class="hm-todo-text" href={t.href}>
                <span class="hm-todo-title">{t.title}</span>
                <span class="hm-todo-target">{t.target}</span>
              </a>
              <span class="hm-todo-since">{t.since}</span>
              <span class="hm-todo-act">
                {#if t.action}
                  <Button size="sm" loading={busy.includes(t.id)} onclick={() => runOnce(t.id, t.action!.run)}>{t.action.label}</Button>
                {:else}
                  <Button size="sm" variant="ghost" onclick={() => void goto(t.href)}>Open</Button>
                {/if}
              </span>
            </li>
          {/each}
        </ul>
        {#if todos.length > 4}
          <button type="button" class="hm-more" onclick={() => (showAll = !showAll)}>
            {showAll ? 'Show fewer' : `Show ${todos.length - 4} more`}
            <Icon name={showAll ? 'chevron-up' : 'chevron-down'} size={14} />
          </button>
        {/if}
      {/if}
    </section>

    {#if m.error && !m.data}
      <ErrorState
        title="Metrics are not available"
        description="The metrics API did not answer. Live values still come from the event stream."
        code={String(m.error.status || '')}
        details={m.error.message}
        onretry={m.reload}
      />
    {/if}

    <!-- Areas ------------------------------------------------------------- -->
    <div class="hm-tiles">
      <StatTile
        label="Network"
        icon="network"
        href="/network"
        loading={!db.ready}
        value={wanNow !== undefined ? Math.round(wanNow) : '–'}
        unit="Mbps down"
        sub="{online} of {db.siteDevices.length} devices online · {db.siteClients.length} clients"
        tone={db.offlineDevices.length ? 'warning' : undefined}
        trend={liveSeries.length >= 6 ? liveSeries : wanSeries}
        labels={liveSeries.length >= 6 ? undefined : labels}
        format={(v) => `${Math.round(v)} Mbps`}
      />
      <StatTile
        label="Compute"
        icon="server"
        href="/compute"
        loading={!db.ready}
        value={avgCpu}
        unit="% CPU"
        sub="{running} of {db.siteHosts.length} hosts running · {memUsed.toFixed(0)} / {memTotal} GB"
        tone={db.unhealthyHosts.length ? 'warning' : undefined}
        trend={m.data?.cpu[0]?.data ?? []}
        labels={labels}
        format={(v) => `${v.toFixed(1)} % CPU`}
      />
      <StatTile
        label="Edge"
        icon="shield"
        href="/edge"
        loading={!db.ready || m.loading}
        value={reqSeries.length ? Math.round(reqSeries.at(-1)!) : '–'}
        unit="req/min"
        sub="p95 {p95.length ? Math.round(p95.at(-1)!) : '–'} ms · {db.zoneId}"
        trend={reqSeries}
        labels={labels}
        format={(v) => `${Math.round(v)} req/min`}
      />
      <StatTile
        label="Observe"
        icon="activity"
        href="/observe/logs"
        loading={!db.ready}
        value={errors30}
        unit={errors30 === 1 ? 'error' : 'errors'}
        sub="Last 30 minutes · {db.firing.length} alerts firing"
        tone={errors30 ? 'danger' : undefined}
        trend={m.data?.latency[0]?.data ?? []}
        labels={labels}
        format={(v) => `p50 ${Math.round(v)} ms`}
      />
    </div>

    <!-- Main chart + activity --------------------------------------------- -->
    <div class="u-board-row">
      <Panel title={view === 'wan' ? 'WAN throughput' : view === 'cpu' ? 'Compute' : 'Requests at the edge'} loading={m.refreshing}>
        {#snippet aside()}
          <Segmented
            value={view}
            onchange={(v) => (view = v as View)}
            items={[
              { value: 'wan', label: 'Throughput' },
              { value: 'cpu', label: 'Compute' },
              { value: 'requests', label: 'Requests' }
            ]}
          />
        {/snippet}
        {#key view}
          <div in:fly={{ y: 6, duration: dur(220) }}>
            {#if view === 'wan'}
              <AreaChart
                label="WAN download and upload"
                palette="classic"
                mirrored
                loading={m.loading}
                series={m.data?.wan.map((s) => ({ name: s.name, data: s.data })) ?? []}
                {labels}
                tipLabel={tip}
                unit="Mbps"
                height={260}
                thresholds={db.site ? [{ value: db.site.wan.downMbps * 0.8, tone: 'warning', label: '80 % of contract' }] : []}
                annotations={m.data?.annotations}
              />
            {:else if view === 'cpu'}
              <AreaChart
                label="CPU and GPU utilisation"
                palette="cool"
                loading={m.loading}
                series={m.data?.cpu.map((s) => ({ name: s.name, data: s.data, muted: s.muted })) ?? []}
                {labels}
                tipLabel={tip}
                unit="%"
                height={260}
                thresholds={[{ value: 80, tone: 'warning', label: 'Saturation' }]}
                annotations={m.data?.annotations}
              />
            {:else}
              <BarChart
                label="Requests per minute"
                palette="cool"
                loading={m.loading}
                series="Requests"
                unit="req/min"
                height={260}
                data={reqBars}
                thresholds={[{ value: 700, tone: 'warning', label: 'Rate limit' }]}
              />
            {/if}
          </div>
        {/key}
      </Panel>

      <Panel title="Activity" aside="Today">
        {#if !db.ready || m.loading}
          <ListSkeleton rows={6} value={false} />
        {:else}
          <Timeline items={activity} dense />
        {/if}
      </Panel>
    </div>

    <!-- Lists ------------------------------------------------------------- -->
    <div class="u-board-trio">
      <Panel title="Busiest hosts" href="/compute">
        <BarList
          loading={!db.ready}
          items={db.siteHosts
            .filter((h) => h.state !== 'Stopped' && h.state !== 'Failed')
            .slice()
            .sort((a, b) => b.cpu - a.cpu)
            .slice(0, 5)
            .map((h, i) => ({ label: h.name, value: h.cpu, display: `${h.cpu} %`, main: i === 0 }))}
          skeletonRows={5}
        />
      </Panel>
      <Panel title="Top clients" href="/network/clients" flush>
        <Table
          dense
          loading={!db.ready}
          skeletonRows={5}
          columns={clientCols}
          rows={topClients.slice(0, 5)}
          rowKey={(c) => c.mac}
          onrowclick={(c) => void goto(`/network/clients?client=${encodeURIComponent(c.mac)}`)}
        />
      </Panel>
      <Panel title="Devices" href="/network">
        {#if !db.ready}
          <ListSkeleton rows={5} sub={false} />
        {:else}
          <ul class="hm-devices">
            {#each db.siteDevices as d (d.id)}
              <li>
                <a href="/network?device={d.id}">{d.name}</a>
                {#if d.state === 'online'}
                  <span class="hm-rate">{rate(d.rxMbps)}</span>
                {:else}
                  <Status tone={d.state === 'offline' ? 'danger' : 'info'} busy={d.state !== 'offline'}>{d.state === 'offline' ? 'Offline' : 'Updating'}</Status>
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
      </Panel>
    </div>
  </div>
</div>

<style>
  /* Needs you */
  .hm-todo {
    border-radius: var(--radius-lg);
    background: var(--bg-100);
    box-shadow: inset 0 0 0 1px var(--line-strong);
    overflow: hidden;
  }
  .hm-todo header {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-4) var(--space-4) var(--space-4) var(--space-5);
  }
  .hm-todo header > div {
    flex: 1;
    min-width: 0;
  }
  .hm-todo h2 {
    margin: 0;
    font-size: 16px;
    line-height: 22px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .hm-todo p {
    margin: 2px 0 0;
    font-size: 13px;
    color: var(--ink-muted);
  }
  .hm-todo-skel {
    width: 220px;
    height: 18px;
    border-radius: 6px;
  }
  .hm-todo :global(.u-lskel) {
    padding: 0 var(--space-5) var(--space-2);
  }
  .hm-todo-mark {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    flex: none;
    border-radius: 50%;
  }
  .hm-todo-mark.is-ok {
    background: color-mix(in srgb, var(--success) 14%, var(--bg-100));
    color: var(--success);
  }
  .hm-todo ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .hm-todo li {
    display: grid;
    grid-template-columns: 80px minmax(0, 1fr) auto 120px;
    align-items: center;
    gap: var(--space-4);
    min-height: 52px;
    padding: var(--space-2) var(--space-4) var(--space-2) var(--space-5);
    border-top: 1px solid var(--line);
    transition: background-color var(--dur-1) var(--ease-out);
  }
  .hm-todo li:hover {
    background: color-mix(in srgb, var(--ink) 3%, transparent);
  }
  .hm-todo-text {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    min-width: 0;
    color: var(--ink);
    text-decoration: none;
  }
  .hm-todo-text:hover .hm-todo-title {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .hm-todo-title {
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
  }
  .hm-todo-target {
    font-family: var(--font-mono);
    font-size: 13px;
    color: var(--ink-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .hm-todo-since {
    font-size: 13px;
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }
  .hm-todo-act {
    display: flex;
    justify-content: flex-end;
  }
  .hm-more {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    width: 100%;
    height: 38px;
    border: 0;
    border-top: 1px solid var(--line);
    background: none;
    color: var(--ink-muted);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
    transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out);
  }
  .hm-more:hover {
    color: var(--ink);
    background: color-mix(in srgb, var(--ink) 3%, transparent);
  }

  /* Area tiles */
  .hm-tiles {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-4);
  }
  @media (max-width: 1100px) {
    .hm-tiles {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  /* Devices */
  .hm-devices {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .hm-devices li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    height: 36px;
    border-bottom: 1px solid var(--line);
    font-size: 13px;
  }
  .hm-devices li:last-child {
    border-bottom: 0;
  }
  .hm-devices a {
    color: var(--ink);
    font-family: var(--font-mono);
    font-weight: 500;
    text-decoration: none;
  }
  .hm-devices a:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .hm-rate {
    font-variant-numeric: tabular-nums;
  }
</style>
