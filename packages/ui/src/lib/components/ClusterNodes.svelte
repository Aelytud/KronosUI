<script lang="ts" module>
  import type { KeyValueItem, Tone } from '../platform/types.js';
  import type { BarGaugeItem } from './BarGauge.svelte';
  import type { ResourceItem } from './ResourceOverview.svelte';

  export type ClusterResourceSummary = ResourceItem;
  export type ClusterGpuPool = BarGaugeItem;

  export interface ClusterNodeMetric {
    total: number;
    reserved: number;
    primary?: number;
    used?: number | null;
    freeText: string;
    totalText: string;
    pct: number;
    ariaLabel?: string;
  }

  export interface ClusterNodeWorkload {
    id: string;
    name: string;
    href?: string;
    namespace?: string;
    meta?: string;
    resourcesText?: string;
    muted?: boolean;
    bad?: boolean;
  }

  export interface ClusterNodeHealth {
    label: string;
    ok: boolean;
    detail?: string;
  }

  export interface ClusterNode {
    id: string;
    name: string;
    ready: boolean;
    subtitle?: string;
    cpu: ClusterNodeMetric;
    memory: ClusterNodeMetric;
    pods?: { used: number | null; total?: number | null };
    workloadsCount?: { running: number; total: number };
    uptime?: string;
    warnings?: string[];
    offlineMessage?: string;
    roomRows?: { label: string; reserved: string; free: string; used?: string }[];
    roomNote?: string;
    health?: ClusterNodeHealth[];
    healthNote?: string;
    primaryWorkloads?: ClusterNodeWorkload[];
    primaryEmptyText?: string;
    otherWorkloads?: ClusterNodeWorkload[];
    otherOverflowText?: string;
    gpuItems?: KeyValueItem[];
    system?: KeyValueItem[];
    taints?: string[];
    labels?: KeyValueItem[];
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { BreadcrumbItem, MetaItem, TableColumn } from '../platform/types.js';
  import BarGauge from './BarGauge.svelte';
  import CapacityBar from './CapacityBar.svelte';
  import ChartPanel from './ChartPanel.svelte';
  import EmptyState from './EmptyState.svelte';
  import Inspector from './Inspector.svelte';
  import KeyValue from './KeyValue.svelte';
  import ListSkeleton from './ListSkeleton.svelte';
  import PageHeader from './PageHeader.svelte';
  import PageLayout from './PageLayout.svelte';
  import Panel from './Panel.svelte';
  import ResourceOverview from './ResourceOverview.svelte';
  import Section from './Section.svelte';
  import SectionDisclosure from './SectionDisclosure.svelte';
  import Status from './Status.svelte';
  import Table from './Table.svelte';

  /**
   * Unified node and cluster capacity overview:
   * - Top ResourceOverview donuts (CPU, Memory, optional Pods/GPU)
   * - Optional GPU pool BarGauge panel
   * - Unified Table with Status + CapacityBar (+ optional Pods/Workloads/Uptime)
   * - Right-hand Inspector with Room breakdown, Health, Workloads, System, Taints, Labels
   */
  interface Props {
    nodes: ClusterNode[];
    resources: ClusterResourceSummary[];
    gpuPools?: ClusterGpuPool[];
    selectedId?: string | null;
    widthKey?: string;
    title?: string;
    description?: string;
    breadcrumbs?: BreadcrumbItem[];
    meta?: MetaItem[];
    actions?: Snippet;
    header?: Snippet;
    before?: Snippet;
    after?: Snippet;
    overviewLabel?: string;
    primaryLabel?: string;
    otherLabel?: string;
    liveLabel?: string;
    workloadsColumnLabel?: string;
    primaryWorkloadsTitle?: string;
    otherWorkloadsTitle?: string;
    emptyTitle?: string;
    emptyDescription?: string;
    loading?: boolean;
    class?: string;
  }

  let {
    nodes,
    resources,
    gpuPools = [],
    selectedId = $bindable(null),
    widthKey = 'kronos-cluster-nodes',
    title,
    description,
    breadcrumbs,
    meta,
    actions,
    header,
    before,
    after,
    overviewLabel = 'Capacity on ready nodes',
    primaryLabel,
    otherLabel,
    liveLabel,
    workloadsColumnLabel = 'Workloads',
    primaryWorkloadsTitle = 'Workloads here',
    otherWorkloadsTitle = 'Largest other workloads',
    emptyTitle = 'No cluster nodes visible',
    emptyDescription = 'Connect a cluster or kubeconfig to inspect node capacity and workloads.',
    loading = false,
    class: className = ''
  }: Props = $props();

  const selected = $derived(nodes.find((n) => n.id === selectedId) ?? null);
  const readyCount = $derived(nodes.filter((n) => n.ready).length);
  const hasPods = $derived(nodes.some((n) => n.pods !== undefined));
  const hasWorkloadsCount = $derived(nodes.some((n) => n.workloadsCount !== undefined));
  const hasUptime = $derived(nodes.some((n) => n.uptime !== undefined || (n.warnings?.length ?? 0) > 0));
  const hasLegend = $derived(Boolean(primaryLabel || otherLabel || liveLabel));

  function nodeTone(n: ClusterNode): Tone {
    if (!n.ready) return 'danger';
    if ((n.warnings?.length ?? 0) > 0) return 'warning';
    return 'success';
  }

  function roomAsKv(n: ClusterNode): KeyValueItem[] {
    return (n.roomRows ?? []).map((r) => ({
      label: r.label,
      value: [
        `${r.reserved} reserved`,
        `${r.free} free`,
        r.used ? `${r.used} in use` : null
      ]
        .filter(Boolean)
        .join(' · '),
      mono: true
    }));
  }

  const columns = $derived.by((): TableColumn<ClusterNode>[] => {
    const cols: TableColumn<ClusterNode>[] = [
      { key: 'name', label: 'Node', sortable: true, render: nodeCell },
      {
        key: 'cpu',
        label: 'CPU',
        sortable: true,
        sortValue: (n) => n.cpu.pct,
        render: cpuCell
      },
      {
        key: 'memory',
        label: 'Memory',
        sortable: true,
        sortValue: (n) => n.memory.pct,
        render: memCell
      }
    ];
    if (hasPods) {
      cols.push({
        key: 'pods',
        label: 'Pods',
        num: true,
        sortable: true,
        sortValue: (n) => n.pods?.used ?? -1,
        render: podsCell
      });
    }
    if (hasWorkloadsCount) {
      cols.push({
        key: 'workloads',
        label: workloadsColumnLabel,
        num: true,
        sortable: true,
        sortValue: (n) => n.workloadsCount?.running ?? 0,
        render: workloadsCell
      });
    }
    if (hasUptime) {
      cols.push({
        key: 'uptime',
        label: 'Status & uptime',
        optional: true,
        render: uptimeCell
      });
    } else {
      cols.push({
        key: 'state',
        label: 'State',
        width: 120,
        render: stateCell
      });
    }
    return cols;
  });
</script>

{#snippet nodeCell(n: ClusterNode)}
  <div class="u-cn-node">
    <Status tone={nodeTone(n)} quiet>
      <span class="u-name u-mono">{n.name}</span>
    </Status>
    {#if n.subtitle}
      <span class="u-cn-sub">{n.subtitle}</span>
    {/if}
  </div>
{/snippet}

{#snippet metricBar(m: ClusterNodeMetric, ready: boolean, offlineMessage?: string)}
  {#if !ready}
    <span class="u-muted">{offlineMessage ?? 'Not ready'}</span>
  {:else}
    <div class="u-cn-meter" class:is-high={m.pct >= 90}>
      <div class="u-cn-meter-num">
        <strong>{m.freeText}</strong> free <span class="u-muted">of {m.totalText}</span>
      </div>
      <CapacityBar
        total={m.total}
        reserved={m.reserved}
        primary={m.primary ?? m.reserved}
        used={m.used ?? null}
        label={m.ariaLabel ?? `${m.freeText} free of ${m.totalText}`}
      />
    </div>
  {/if}
{/snippet}

{#snippet cpuCell(n: ClusterNode)}
  {@render metricBar(n.cpu, n.ready, n.offlineMessage)}
{/snippet}

{#snippet memCell(n: ClusterNode)}
  {@render metricBar(n.memory, n.ready)}
{/snippet}

{#snippet podsCell(n: ClusterNode)}
  {#if !n.ready}
    <span class="u-muted">—</span>
  {:else if n.pods}
    <span>{n.pods.used ?? 'N/A'}{#if n.pods.total}<span class="u-muted">&nbsp;/ {n.pods.total}</span>{/if}</span>
  {:else}
    <span class="u-muted">—</span>
  {/if}
{/snippet}

{#snippet workloadsCell(n: ClusterNode)}
  {#if !n.ready}
    <span class="u-muted">—</span>
  {:else if n.workloadsCount && n.workloadsCount.total > 0}
    <span>{n.workloadsCount.running} <span class="u-muted">/ {n.workloadsCount.total}</span></span>
  {:else}
    <span>0</span>
  {/if}
{/snippet}

{#snippet uptimeCell(n: ClusterNode)}
  <div class="u-cn-uptime">
    {#if n.uptime}<span>{n.uptime}</span>{/if}
    {#each n.warnings ?? [] as w (w)}
      <Status tone="warning">{w}</Status>
    {/each}
    {#if !n.uptime && (n.warnings?.length ?? 0) === 0}
      <Status tone={nodeTone(n)}>{n.ready ? 'Ready' : 'Not ready'}</Status>
    {/if}
  </div>
{/snippet}

{#snippet stateCell(n: ClusterNode)}
  <Status tone={nodeTone(n)}>{n.ready ? 'Ready' : 'Not ready'}</Status>
{/snippet}

{#snippet bodyContent()}
  {#if before}{@render before()}{/if}

  {#if loading && nodes.length === 0}
    <ListSkeleton rows={4} />
  {:else if nodes.length === 0}
    <EmptyState align="start" title={emptyTitle} description={emptyDescription} />
  {:else}
    <ResourceOverview label={overviewLabel} items={resources} />

    {#if gpuPools.length > 0}
      <ChartPanel title="Cluster GPU pools" description="Allocated accelerators across node pools">
        <BarGauge items={gpuPools} />
      </ChartPanel>
    {/if}

    <Panel title="Nodes" flush>
      {#snippet aside()}
        <Status tone={readyCount === nodes.length ? 'success' : 'warning'}>
          {readyCount} / {nodes.length} ready
        </Status>
        {#if hasLegend}
          <div class="u-cn-legend">
            {#if primaryLabel}<span><i class="is-primary"></i>{primaryLabel}</span>{/if}
            {#if otherLabel}<span><i class="is-other"></i>{otherLabel}</span>{/if}
            {#if liveLabel}<span><i class="is-live"></i>{liveLabel}</span>{/if}
          </div>
        {/if}
      {/snippet}

      <Table
        {columns}
        rows={nodes}
        rowKey={(n) => n.id}
        selected={selectedId}
        onrowclick={(n) => {
          selectedId = selectedId === n.id ? null : n.id;
        }}
      />
    </Panel>
  {/if}

  {#if after}{@render after()}{/if}
{/snippet}

{#snippet inspectorContent()}
  {#if selected}
    <Inspector
      title={selected.name}
      subtitle={selected.subtitle}
      {widthKey}
      onclose={() => (selectedId = null)}
    >
      {#snippet status()}
        <Status tone={nodeTone(selected)}>{selected.ready ? 'Ready' : 'Not ready'}</Status>
      {/snippet}

      {#if selected.roomRows && selected.roomRows.length > 0}
        <Section title="Capacity & room">
          <KeyValue items={roomAsKv(selected)} />
          {#if selected.roomNote}
            <p class="u-cn-note">{selected.roomNote}</p>
          {/if}
        </Section>
      {/if}

      {#if selected.gpuItems && selected.gpuItems.length > 0}
        <Section title="Accelerators">
          <KeyValue items={selected.gpuItems} />
        </Section>
      {/if}

      {#if selected.health && selected.health.length > 0}
        <Section title="Health">
          <ul class="u-cn-health">
            {#each selected.health as h (h.label)}
              <li>
                <Status tone={h.ok ? 'success' : 'danger'}>
                  {h.label}{#if h.detail}: {h.detail}{/if}
                </Status>
              </li>
            {/each}
          </ul>
          {#if selected.healthNote}
            <p class="u-cn-note">{selected.healthNote}</p>
          {/if}
        </Section>
      {/if}

      {#if selected.primaryWorkloads !== undefined}
        <Section title={primaryWorkloadsTitle}>
          {#if selected.primaryWorkloads.length === 0}
            <p class="u-cn-note">{selected.primaryEmptyText ?? 'No primary workloads scheduled on this node.'}</p>
          {:else}
            <ul class="u-cn-list">
              {#each selected.primaryWorkloads as w (w.id)}
                <li>
                  <div class="u-cn-li-main">
                    {#if w.href}
                      <a href={w.href} class="u-cn-li-name" class:is-muted={w.muted}>{w.name}</a>
                    {:else}
                      <span class="u-cn-li-name" class:is-muted={w.muted}>{w.name}</span>
                    {/if}
                    {#if w.meta}
                      <span class="u-cn-li-meta" class:is-bad={w.bad}>{w.meta}</span>
                    {/if}
                  </div>
                  {#if w.resourcesText}
                    <span class="u-cn-li-res u-mono">{w.resourcesText}</span>
                  {/if}
                </li>
              {/each}
            </ul>
          {/if}
        </Section>
      {/if}

      {#if selected.otherWorkloads && selected.otherWorkloads.length > 0}
        <Section title={otherWorkloadsTitle}>
          <ul class="u-cn-list">
            {#each selected.otherWorkloads as w (w.id)}
              <li>
                <div class="u-cn-li-main">
                  <span class="u-cn-li-name is-muted">{w.name}</span>
                  {#if w.namespace}
                    <span class="u-cn-li-meta u-mono">{w.namespace}</span>
                  {/if}
                </div>
                {#if w.resourcesText}
                  <span class="u-cn-li-res u-mono">{w.resourcesText}</span>
                {/if}
              </li>
            {/each}
          </ul>
          {#if selected.otherOverflowText}
            <p class="u-cn-note">{selected.otherOverflowText}</p>
          {/if}
        </Section>
      {/if}

      {#if selected.system && selected.system.length > 0}
        <Section title="System">
          <KeyValue items={selected.system} />
        </Section>
      {/if}

      {#if selected.taints && selected.taints.length > 0}
        <Section title="Taints">
          <p class="u-cn-note">Only pods that tolerate these may start here.</p>
          <ul class="u-cn-taints">
            {#each selected.taints as t (t)}
              <li class="u-mono">{t}</li>
            {/each}
          </ul>
        </Section>
      {/if}

      {#if selected.labels && selected.labels.length > 0}
        <SectionDisclosure title={`Labels (${selected.labels.length})`}>
          <KeyValue items={selected.labels} />
        </SectionDisclosure>
      {/if}
    </Inspector>
  {/if}
{/snippet}

{#if header || title}
  <PageLayout variant="split" class={className}>
    {#snippet header()}
      {#if header}
        {@render header()}
      {:else if title}
        <PageHeader {title} {description} {breadcrumbs} {meta} {actions} />
      {/if}
    {/snippet}

    {@render bodyContent()}

    {#snippet inspector()}
      {@render inspectorContent()}
    {/snippet}
  </PageLayout>
{:else}
  <div class={['u-page-split', className].filter(Boolean).join(' ')}>
    <div class="u-cn-inline-main">
      {@render bodyContent()}
    </div>
    {@render inspectorContent()}
  </div>
{/if}
