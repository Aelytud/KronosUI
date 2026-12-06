<script lang="ts">
  import { BarChart, LogView, MultiSelect, PageHeader, Panel } from '$lib';
  import { db } from '../../../../demo/store.svelte.js';
  import { clock } from '../../../../demo/format.js';
  import type { LogEntry } from '../../../../demo/types.js';

  let query = $state('');
  let level = $state<'all' | 'warn' | 'error'>('all');
  let sources = $state<string[]>([]);
  let follow = $state(true);
  let wrap = $state(false);

  const siteLogs = $derived(db.logs.filter((l) => l.site === db.siteId));
  const allSources = $derived(
    [...new Set(siteLogs.map((l) => l.source.split(':')[0]!))].sort().map((s) => ({ value: s, label: s }))
  );

  const matches = (l: LogEntry) => {
    if (sources.length && !sources.includes(l.source.split(':')[0]!)) return false;
    if (level === 'warn' && l.level !== 'warn' && l.level !== 'error') return false;
    if (level === 'error' && l.level !== 'error') return false;
    const q = query.trim().toLowerCase();
    return !q || l.msg.toLowerCase().includes(q) || l.source.toLowerCase().includes(q);
  };

  // LogView filters text and level itself; sources are narrowed here.
  const lines = $derived(
    siteLogs
      .filter((l) => !sources.length || sources.includes(l.source.split(':')[0]!))
      .map((l) => ({ id: l.id, time: clock(l.time, true), level: l.level, source: l.source, msg: l.msg }))
  );

  // Log volume per minute over the last 30 minutes, with the same filter, stacked by level.
  const LEVELS = ['debug', 'info', 'warn', 'error'] as const;
  const volume = $derived.by(() => {
    const end = Math.floor(db.now() / 60_000) * 60_000;
    const bucketsN = 30;
    const counts = Array.from({ length: bucketsN }, () => [0, 0, 0, 0]);
    for (const l of siteLogs) {
      if (!matches(l)) continue;
      const i = bucketsN - 1 - Math.floor((end - Math.floor(Date.parse(l.time) / 60_000) * 60_000) / 60_000);
      const k = LEVELS.indexOf(l.level as (typeof LEVELS)[number]);
      if (i >= 0 && i < bucketsN && k >= 0) counts[i]![k]! += 1;
    }
    return counts.map((parts, i) => {
      const t = end - (bucketsN - 1 - i) * 60_000;
      return { value: parts.reduce((a, b) => a + b, 0), parts, label: clock(t), tip: clock(t) };
    });
  });
  const errCount = $derived(siteLogs.filter((l) => l.level === 'error').length);

  const matching = $derived(siteLogs.filter(matches).length);
</script>

<div class="u-main-col">
  <PageHeader
    title="Logs"
    loading={!db.ready}
    meta={[
      { value: matching, label: 'matching lines' },
      { value: errCount, label: errCount === 1 ? 'error' : 'errors', tone: errCount ? 'danger' : undefined },
      { value: siteLogs.filter((l) => l.level === 'warn').length, label: 'warnings', tone: 'warning' }
    ]}
  >
    {#snippet actions()}
      <MultiSelect placeholder="All sources" bind:value={sources} options={allSources} />
    {/snippet}
  </PageHeader>

  <div class="u-board">
    <Panel title="Log volume" aside="Last 30 minutes, 1 min buckets">
      <BarChart
        label="Matching log lines per minute"
        loading={!db.ready}
        series="Lines"
        height={120}
        data={volume}
        stack={[
          { name: 'Debug', tone: 'muted' },
          { name: 'Info', tone: 'info' },
          { name: 'Warn', tone: 'warning' },
          { name: 'Error', tone: 'danger' }
        ]}
      />
    </Panel>
  </div>

  <div class="u-main-body lg-body">
    <LogView loading={!db.ready} {lines} bind:query bind:level bind:follow bind:wrap height={520} />
    <p class="lg-foot">
      {#if db.conn === 'live' && db.settings.liveTicks}
        New lines stream in as the backend writes them.
      {:else}
        The stream is paused; lines up to {db.logs.at(-1) ? clock(db.logs.at(-1)!.time, true) : '–'} are shown.
      {/if}
    </p>
  </div>
</div>

<style>
  .lg-body {
    padding-top: 0;
  }
  .lg-foot {
    margin: 0;
    font-size: 13px;
    color: var(--ink-muted);
  }
</style>
