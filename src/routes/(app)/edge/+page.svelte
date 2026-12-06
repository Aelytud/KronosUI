<script lang="ts">
  import {
    AreaChart,
    BarChart,
    BarList,
    ErrorState,
    KpiStrip,
    PageHeader,
    Panel,
    Table,
    TimeRangePicker,
    type TableColumn
  } from '$lib';
  import ZoneSelect from '../../../demo/ZoneSelect.svelte';
  import { RANGE_OPTIONS } from '../../../demo/ranges.js';
  import { db, query, request, savePrefs } from '../../../demo/store.svelte.js';
  import { bucketLabel, count, dateTime, delta, RANGE_LABEL, RANGE_PERIOD } from '../../../demo/format.js';
  import type { TrafficSummary } from '../../../demo/types.js';

  const q = query(
    () => `${db.zoneId}/${db.range}`,
    () => request<TrafficSummary>('GET', `/api/zones/${db.zoneId}/analytics?range=${db.range}`)
  );

  const t = $derived(q.data);
  const labels = $derived(t?.labels.map((l) => bucketLabel(l, db.range)) ?? []);
  const tip = (i: number) => (t ? dateTime(t.labels[i]!) : '');
  const period = $derived(RANGE_PERIOD[db.range]);

  type PathRow = TrafficSummary['paths'][number];
  const pathCols: TableColumn<PathRow>[] = [
    { key: 'path', label: 'Path', mono: true },
    { key: 'requests', label: 'Requests', num: true, sortable: true, text: (r) => count(r.requests) },
    { key: 'p95ms', label: 'p95', num: true, sortable: true, text: (r) => `${r.p95ms} ms` }
  ];
</script>

<div class="u-main-col">
  <PageHeader title="Analytics" description="Traffic through the edge proxy for {db.zoneId}.">
    {#snippet actions()}
      <ZoneSelect />
      <TimeRangePicker
        options={RANGE_OPTIONS}
        value={db.range}
        refresh={db.refresh}
        refreshing={q.refreshing}
        onchange={(v) => {
          db.range = v as typeof db.range;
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

  {#if q.error && !t}
    <div class="u-main-body">
      <ErrorState
        title="Analytics did not load"
        description="The analytics API for {db.zoneId} did not answer in time."
        code={String(q.error.status || '')}
        details={q.error.message}
        onretry={q.reload}
      />
    </div>
  {:else}
    <div class="u-board">
      <Panel title="Summary" pill={RANGE_LABEL[db.range]} aside={t ? `${RANGE_PERIOD[db.range].replace('vs ', 'Compared with the ')}` : undefined} loading={q.refreshing} flush>
        {#if t}
          <KpiStrip
            loading={q.loading}
            items={[
              { label: 'Requests', value: count(t.totals.requests), delta: delta(t.totals.requests, t.totals.prev.requests), period },
              { label: 'Unique visitors', value: count(t.totals.uniqueVisitors), delta: delta(t.totals.uniqueVisitors, t.totals.prev.uniqueVisitors), period },
              { label: 'Served from cache', value: t.totals.cachedPct.toFixed(1), unit: '%', note: `${count(t.cached.reduce((a, b) => a + b, 0))} requests` },
              { label: 'Bandwidth', value: t.totals.bandwidthGb.toFixed(1), unit: 'GB', delta: delta(t.totals.bandwidthGb, t.totals.prev.bandwidthGb), period },
              { label: 'Threats stopped', value: count(t.totals.threats), delta: delta(t.totals.threats, t.totals.prev.threats), goodWhen: 'down', period }
            ]}
          />
        {:else}
          <KpiStrip
            loading
            sparklines={false}
            items={['Requests', 'Unique visitors', 'Served from cache', 'Bandwidth', 'Threats stopped'].map((label) => ({ label, value: '' }))}
          />
        {/if}
      </Panel>

      <div class="u-board-row">
        <Panel title="Requests" aside={t?.bucketLabel} loading={q.refreshing} class="an-wide">
          <AreaChart
            label="Requests, served from cache, and origin miss"
            palette="classic"
            loading={q.loading}
            series={t
              ? [
                  { name: 'All requests', data: t.requests },
                  { name: 'From cache', data: t.cached },
                  { name: 'Origin miss', data: t.requests.map((r, i) => Math.max(0, r - (t.cached[i] ?? 0))) }
                ]
              : []}
            {labels}
            tipLabel={tip}
            height={240}
          />
        </Panel>
        <Panel title="Status codes">
          <BarList
            loading={q.loading}
            items={(t?.status ?? []).map((s, i) => ({ label: s.code, value: s.count, display: count(s.count), main: i === 0 }))}
          />
        </Panel>
      </div>

      <div class="u-board-row">
        <Panel title="Threats stopped" aside={t?.bucketLabel} loading={q.refreshing} class="an-wide">
          <BarChart
            label="Blocked and challenged requests"
            palette="warm"
            loading={q.loading}
            series="Threats"
            height={180}
            data={(t?.threats ?? []).map((v, i) => ({ value: v, label: labels[i], tip: tip(i) }))}
          />
        </Panel>
        <Panel title="Countries">
          <BarList
            loading={q.loading}
            items={(t?.countries ?? []).slice(0, 6).map((c, i) => ({ label: c.name, value: c.requests, display: count(c.requests), main: i === 0 }))}
          />
        </Panel>
      </div>

      <Panel title="Top paths" loading={q.refreshing}>
        <Table dense loading={q.loading} skeletonRows={6} columns={pathCols} rows={t?.paths ?? []} rowKey={(r) => r.path} defaultSort={{ key: 'requests', dir: 'desc' }} />
      </Panel>
    </div>
  {/if}
</div>

<style>
</style>
