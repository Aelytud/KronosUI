<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    AreaChart,
    BarChart,
    BarList,
    Button,
    Callout,
    DateRangePicker,
    Donut,
    KpiStrip,
    LoadingBar,
    MetricList,
    PageHeader,
    Panel,
    Switch,
    UptimeBar
  } from '$lib';
  import { UPTIME_DAYS, getBackend, refreshTelemetry } from './mock-backend.svelte.js';

  const backend = getBackend();

  const totalMemUsed = $derived(backend.hosts.reduce((acc, h) => acc + h.memUsed, 0));
  const totalMemMax = $derived(backend.hosts.reduce((acc, h) => acc + h.memMax, 0));
  const avgCpu = $derived(
    backend.hosts.length > 0
      ? Math.round(backend.hosts.reduce((acc, h) => acc + h.cpu, 0) / backend.hosts.length)
      : 0
  );
  const firstDegraded = $derived(
    backend.hosts.find((h) => h.state === 'Degraded' || h.state === 'Failed')
  );
</script>

<div class="u-main-col">
  <PageHeader
    breadcrumbs={[{ label: backend.cluster.name }, { label: 'Overview' }]}
    title="{backend.cluster.name} · telemetry"
    meta={[
      { value: backend.runningCount, label: 'running', tone: 'success' },
      ...(backend.degradedCount > 0
        ? [{ value: backend.degradedCount, label: 'attention', tone: 'warning' as const }]
        : []),
      { value: `${avgCpu} %`, label: 'CPU' },
      { value: `${totalMemUsed.toFixed(1)} / ${totalMemMax} GB`, label: 'memory' }
    ]}
  >
    {#snippet actions()}
      <Switch label="Live stream" bind:checked={backend.liveTicks} />
      <DateRangePicker onchange={(_r, presetId) => refreshTelemetry(presetId ?? 'Custom')} />
    {/snippet}
  </PageHeader>

  {#if backend.isBusy}
    <LoadingBar label="Updating cluster telemetry" />
  {/if}

  {#if firstDegraded}
    <div style="padding: 0 var(--space-6) var(--space-4);">
      <Callout tone={firstDegraded.state === 'Failed' ? 'danger' : 'warning'} word={firstDegraded.name}>
        {firstDegraded.facts}.
        {#snippet action()}
          <Button
            size="sm"
            variant="secondary"
            onclick={() => {
              backend.selectedHostId = firstDegraded.id;
              void goto('/hosts');
            }}
          >
            Inspect host
          </Button>
        {/snippet}
      </Callout>
    </div>
  {/if}

  <div class="u-board">
    <Panel title="Fleet vitals" aside={backend.rangeLabel}>
      <KpiStrip
        items={[
          {
            label: 'Cluster CPU',
            value: avgCpu,
            unit: '%',
            delta: -3.2,
            goodWhen: 'down',
            period: 'vs yesterday',
            trend: backend.areaSeries[0]?.data ?? []
          },
          {
            label: 'Memory allocated',
            value: totalMemUsed.toFixed(1),
            unit: `GB / ${totalMemMax} GB`,
            delta: 4.1,
            period: 'vs last week',
            trend: backend.areaSeries[1]?.data ?? []
          },
          {
            label: '30-day availability',
            value: '99.84',
            unit: '%',
            note: `${backend.degradedCount} host(s) degraded`,
            trend: [99, 100, 100, 99, 100, 96, 100, 99],
            trendKind: 'bars',
            trendTarget: 98
          }
        ]}
      />
    </Panel>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-px bg-[var(--line)]">
      <Panel
        title="Compute utilization"
        aside="15-min buckets"
        class="lg:col-span-2"
        menu={[
          { label: 'Refresh sample', onSelect: () => refreshTelemetry() },
          {
            label: backend.liveTicks ? 'Pause live stream' : 'Start live stream',
            onSelect: () => (backend.liveTicks = !backend.liveTicks)
          }
        ]}
      >
        <AreaChart
          label="Cluster CPU and GPU compute"
          series={backend.areaSeries}
          labels={backend.timeLabels}
          unit="%"
          height={230}
          thresholds={[{ value: 75, tone: 'warning', label: 'Target ceiling' }]}
          annotations={[{ at: 5, label: 'deploy v0.1.0' }]}
        />
      </Panel>

      <Panel title="Key metrics">
        <MetricList
          items={[
            {
              label: 'Selkies stream RTT',
              description: 'WebSocket frame latency',
              value: '4.2',
              unit: 'ms',
              delta: -12.4,
              goodWhen: 'down',
              period: 'vs yesterday',
              trend: [6.2, 5.8, 5.1, 4.9, 4.4, 4.2],
              status: { tone: 'success' }
            },
            {
              label: 'Cluster health',
              description: `${backend.runningCount} of ${backend.hosts.length} hosts ready`,
              value: String(backend.degradedCount),
              unit: 'alerts',
              note: backend.degradedCount > 0 ? 'Open Hosts to recover' : 'Nominal',
              status: { tone: backend.degradedCount > 0 ? 'warning' : 'success' }
            },
            {
              label: 'Ingress req/min',
              description: 'Authentik + proxy edge',
              value: String(backend.requestBars[backend.requestBars.length - 1]?.value ?? 0),
              delta: 8.6,
              period: 'vs 1 h ago',
              trend: backend.requestBars.map((b) => b.value),
              trendKind: 'bars'
            }
          ]}
        />
      </Panel>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-px bg-[var(--line)]">
      <Panel title="Ingress throughput" class="lg:col-span-2">
        <BarChart
          label="Ingress requests per bucket"
          data={backend.requestBars}
          series="Requests"
          unit="req/m"
          height={180}
          every={2}
          thresholds={[{ value: 700, tone: 'warning', label: 'High load' }]}
        />
      </Panel>

      <Panel title="Capacity & 30d uptime">
        <div class="flex items-center gap-6">
          <Donut
            value={totalMemUsed}
            max={totalMemMax || 1}
            center="{Math.round((totalMemUsed / (totalMemMax || 1)) * 100)}%"
            sub="RAM used"
            label="Memory usage"
            size={108}
          />
          <div class="flex-1 min-w-0">
            <BarList
              items={[
                { label: 'pve-02 (GPU)', value: 46, display: '46 GB', main: true },
                { label: 'pve-01 (Core)', value: 25, display: '25 GB' },
                { label: 'nas-01 (ZFS)', value: 12, display: '12 GB' }
              ]}
            />
          </div>
        </div>
        <UptimeBar label="Gateway & Authentik outpost" percent="99.84%" days={UPTIME_DAYS} />
      </Panel>
    </div>
  </div>
</div>
