<script lang="ts">
  import {
    BarChart,
    BarList,
    Button,
    ErrorState,
    Input,
    Inspector,
    KeyValue,
    Method,
    PageHeader,
    Panel,
    Pagination,
    Section,
    Segmented,
    Status,
    Table,
    TimeRangePicker,
    pushToast,
    type TableColumn,
    type Tone
  } from '$lib';
  import ZoneSelect from '../../../../demo/ZoneSelect.svelte';
  import { RANGE_OPTIONS } from '../../../../demo/ranges.js';
  import { db, query, request, savePrefs } from '../../../../demo/store.svelte.js';
  import { ago, bucketLabel, dateTime, RANGE_LABEL } from '../../../../demo/format.js';
  import { param, setParam } from '../../../../demo/url.js';
  import type { SecurityEvent } from '../../../../demo/types.js';

  const q = query(
    () => `${db.zoneId}/${db.range}`,
    () => request<SecurityEvent[]>('GET', `/api/zones/${db.zoneId}/security?range=${db.range}`)
  );

  let action = $state<'all' | 'block' | 'challenge' | 'allow'>('all');
  let filter = $state('');
  let pageNo = $state(1);
  const PAGE = 15;

  const ACTION: Record<SecurityEvent['action'], { word: string; tone?: Tone }> = {
    block: { word: 'Blocked', tone: 'danger' },
    challenge: { word: 'Challenged', tone: 'warning' },
    managed_challenge: { word: 'Managed challenge', tone: 'warning' },
    log: { word: 'Logged' },
    allow: { word: 'Allowed', tone: 'success' }
  };

  const events = $derived(q.data ?? []);
  const rows = $derived(
    events.filter((e) => {
      if (action === 'block' && e.action !== 'block') return false;
      if (action === 'challenge' && !e.action.includes('challenge')) return false;
      if (action === 'allow' && e.action !== 'allow') return false;
      const s = filter.trim().toLowerCase();
      return !s || e.ip.includes(s) || e.path.toLowerCase().includes(s) || e.rule.toLowerCase().includes(s) || e.country.toLowerCase() === s;
    })
  );
  const paged = $derived(rows.slice((pageNo - 1) * PAGE, pageNo * PAGE));

  function top<K extends keyof SecurityEvent>(key: K, n = 5) {
    const counts = new Map<string, number>();
    for (const e of events) counts.set(String(e[key]), (counts.get(String(e[key])) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  }

  // Events over time, stacked by what the edge did: the Cloudflare Security Events histogram.
  const timeline = $derived.by(() => {
    if (!events.length) return [];
    const N = 40;
    const end = db.now();
    const start = Math.min(...events.map((e) => Date.parse(e.time)));
    const step = Math.max(1, (end - start) / N);
    const buckets = Array.from({ length: N }, () => [0, 0, 0]);
    for (const e of events) {
      const i = Math.min(N - 1, Math.floor((Date.parse(e.time) - start) / step));
      const k = e.action === 'block' ? 2 : e.action.includes('challenge') ? 1 : 0;
      buckets[i]![k]! += 1;
    }
    return buckets.map((parts, i) => {
      const t = new Date(start + i * step).toISOString();
      return { value: parts[0]! + parts[1]! + parts[2]!, parts, label: bucketLabel(t, db.range), tip: dateTime(t) };
    });
  });

  const selected = $derived(events.find((e) => e.id === param('event')) ?? null);

  const columns: TableColumn<SecurityEvent>[] = [
    { key: 'time', label: 'Time', mono: true, muted: true, width: 120, text: (e) => dateTime(e.time) },
    { key: 'action', label: 'Action', width: 150, render: actionCell },
    { key: 'rule', label: 'Rule' },
    { key: 'country', label: 'Country', mono: true, width: 72 },
    { key: 'ip', label: 'Source IP', mono: true },
    { key: 'path', label: 'Request', mono: true, truncate: true, render: reqCell }
  ];
</script>

{#snippet actionCell(e: SecurityEvent)}
  <Status tone={ACTION[e.action].tone}>{ACTION[e.action].word}</Status>
{/snippet}

{#snippet reqCell(e: SecurityEvent)}
  <span class="sec-req" title="{e.method} {e.path}"><Method method={e.method} /><span>{e.path}</span></span>
{/snippet}

<div class="u-main-col">
  <PageHeader
    loading={!q.data}
    title="Security events"
    meta={q.data
      ? [
          { value: events.filter((e) => e.action === 'block').length, label: 'blocked' },
          { value: events.filter((e) => e.action.includes('challenge')).length, label: 'challenged' },
          { value: new Set(events.map((e) => e.ip)).size, label: 'source IPs' }
        ]
      : [
          { value: '00', label: 'blocked' },
          { value: '00', label: 'challenged' },
          { value: '00', label: 'source IPs' }
        ]}
  >
    {#snippet actions()}
      <ZoneSelect />
      <TimeRangePicker
        options={RANGE_OPTIONS}
        value={db.range}
        refresh={db.refresh}
        refreshing={q.refreshing}
        onchange={(v) => {
          db.range = v as typeof db.range;
          pageNo = 1;
          savePrefs();
        }}
        onrefreshchange={(s) => {
          db.refresh = s;
          savePrefs();
        }}
        onrefresh={q.reload}
      />
    {/snippet}
  </PageHeader>

  {#if q.error && !q.data}
    <div class="u-main-body">
      <ErrorState title="Events did not load" code={String(q.error.status || '')} details={q.error.message} onretry={q.reload} />
    </div>
  {:else}
    <div class="u-board">
      <Panel title="Events by action" aside={RANGE_LABEL[db.range]} loading={q.refreshing}>
        <BarChart
          label="Security events over time"
          series="Events"
          height={150}
          data={timeline}
          loading={!q.data}
          stack={[
            { name: 'Allowed or logged', tone: 'muted' },
            { name: 'Challenged', tone: 'warning' },
            { name: 'Blocked', tone: 'danger' }
          ]}
        />
      </Panel>
      <div class="u-board-trio">
        <Panel title="Top rules" loading={q.refreshing}>
          <BarList loading={!q.data} items={top('rule').map(([k, v], i) => ({ label: k, value: v, display: String(v), main: i === 0 }))} />
        </Panel>
        <Panel title="Top sources" loading={q.refreshing}>
          <BarList loading={!q.data} items={top('ip').map(([k, v], i) => ({ label: k, value: v, display: String(v), main: i === 0 }))} />
        </Panel>
        <Panel title="Top paths" loading={q.refreshing}>
          <BarList loading={!q.data} items={top('path').map(([k, v], i) => ({ label: k, value: v, display: String(v), main: i === 0 }))} />
        </Panel>
      </div>
    </div>

    <div class="u-main-body">
      <div class="u-toolbar">
        <Input icon="search" placeholder="IP, path, rule or country" hotkey="/" bind:value={filter} oninput={() => (pageNo = 1)} />
        <Segmented
          value={action}
          onchange={(v) => {
            action = v as typeof action;
            pageNo = 1;
          }}
          items={[
            { value: 'all', label: 'All' },
            { value: 'block', label: 'Blocked' },
            { value: 'challenge', label: 'Challenged' },
            { value: 'allow', label: 'Allowed' }
          ]}
        />
      </div>
      <Table
        loading={!q.data}
        {columns}
        rows={paged}
        rowKey={(e) => e.id}
        selected={selected?.id ?? null}
        onrowclick={(e) => setParam('event', selected?.id === e.id ? null : e.id)}
      >
        {#snippet footer()}
          {#if rows.length > PAGE}
            <Pagination total={rows.length} size={PAGE} bind:page={pageNo} />
          {:else}
            <span><b>{rows.length}</b> {rows.length === 1 ? 'event' : 'events'}</span>
          {/if}
        {/snippet}
      </Table>
    </div>
  {/if}
</div>

{#if selected}
  {@const e = selected}
  <Inspector title="{e.method} {e.path}" subtitle="{e.host} · {ago(e.time, db.now())}" onclose={() => setParam('event', null)}>
    {#snippet status()}
      <Status tone={ACTION[e.action].tone}>{ACTION[e.action].word}</Status>
    {/snippet}
    {#snippet actions()}
      <Button
        size="sm"
        variant="danger"
        onclick={() => pushToast({ title: `Rule added: block ${e.ip}`, description: 'IP access rule on ' + db.zoneId, tone: 'success' })}
      >
        Block {e.ip}
      </Button>
    {/snippet}
    <Section title="Match">
      <KeyValue
        items={[
          { label: 'Rule', value: e.rule },
          { label: 'Service', value: e.source },
          { label: 'Time', value: dateTime(e.time) }
        ]}
      />
    </Section>
    <Section title="Request">
      <KeyValue
        items={[
          { label: 'Source IP', value: e.ip, mono: true, copy: true },
          { label: 'Country', value: e.country, mono: true },
          { label: 'Host', value: e.host, mono: true },
          { label: 'Path', value: e.path, mono: true }
        ]}
      />
      <p class="sec-ua">{e.ua}</p>
    </Section>
  </Inspector>
{/if}

<style>
  .sec-req {
    display: flex;
    align-items: baseline;
    min-width: 0;
  }
  .sec-req > span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sec-ua {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 13px;
    color: var(--ink-muted);
    word-break: break-word;
  }
</style>
