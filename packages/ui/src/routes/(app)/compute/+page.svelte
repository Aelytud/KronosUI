<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    Button,
    EmptyState,
    Input,
    Kbd,
    MultiSelect,
    PageHeader,
    Segmented,
    Status,
    Table,
    registerHotkey,
    type TableColumn
  } from '$lib';
  import ConsoleDialog from '../../../demo/ConsoleDialog.svelte';
  import HostInspector from '../../../demo/HostInspector.svelte';
  import { api, db } from '../../../demo/store.svelte.js';
  import { since } from '../../../demo/format.js';
  import { HOST_BUSY, HOST_TONE } from '../../../demo/tones.js';
  import { param, setParam } from '../../../demo/url.js';
  import type { Host } from '../../../demo/types.js';

  let filter = $state('');
  let stateFilter = $state<'all' | 'running' | 'attention' | 'stopped'>('all');
  let tags = $state<string[]>([]);
  let consoleOpen = $state(false);
  let consoleHost = $state<Host | null>(null);

  const selected = $derived(db.siteHosts.find((h) => String(h.id) === param('host')) ?? null);

  const allTags = $derived(
    [...new Set(db.siteHosts.flatMap((h) => h.tags))].sort().map((t) => ({ value: t, label: t }))
  );

  const rows = $derived(
    db.siteHosts.filter((h) => {
      if (stateFilter === 'running' && h.state !== 'Running') return false;
      if (stateFilter === 'attention' && h.state !== 'Degraded' && h.state !== 'Failed') return false;
      if (stateFilter === 'stopped' && h.state !== 'Stopped') return false;
      if (tags.length && !tags.some((t) => h.tags.includes(t))) return false;
      const q = filter.trim().toLowerCase();
      return !q || h.name.includes(q) || h.ip.includes(q) || h.node.includes(q) || String(h.id).includes(q);
    })
  );

  const memUsed = $derived(db.siteHosts.reduce((a, h) => a + h.memUsed, 0));
  const memMax = $derived(db.siteHosts.reduce((a, h) => a + h.memMax, 0));

  // j / k move through the visible rows, like every list in Kronos.
  $effect(() => {
    const move = (d: number) => () => {
      if (!rows.length) return;
      const i = rows.findIndex((h) => h.id === selected?.id);
      const next = rows[(i + d + rows.length) % rows.length]!;
      setParam('host', next.id);
    };
    const offs = [
      registerHotkey('j', move(1), { label: 'Next host', group: 'List' }),
      registerHotkey('k', move(-1), { label: 'Previous host', group: 'List' })
    ];
    return () => offs.forEach((o) => o());
  });

  const columns: TableColumn<Host>[] = [
    { key: 'name', label: 'Name', sortable: true, render: nameCell },
    { key: 'id', label: 'ID', mono: true, muted: true, width: 64, sortable: true, optional: true },
    { key: 'kind', label: 'Type', width: 56, muted: true, optional: true },
    { key: 'node', label: 'Node', mono: true, sortable: true },
    { key: 'ip', label: 'Address', mono: true },
    { key: 'cpu', label: 'CPU', num: true, sortable: true, width: 132, render: cpuCell },
    { key: 'memUsed', label: 'Memory', num: true, sortable: true, text: (h) => `${h.memUsed.toFixed(1)} / ${h.memMax} GB` },
    { key: 'bootedAt', label: 'Uptime', num: true, sortable: true, sortValue: (h) => (h.bootedAt ? -Date.parse(h.bootedAt) : -Infinity), text: (h) => since(h.bootedAt, db.now()) },
    { key: 'state', label: 'State', width: 124, live: true, render: stateCell }
  ];

  function openConsole(h: Host): void {
    consoleHost = h;
    consoleOpen = true;
  }
</script>

{#snippet nameCell(h: Host)}
  <span class="u-name">{h.name}</span>
{/snippet}

{#snippet cpuCell(h: Host)}
  {#if h.state === 'Stopped' || h.state === 'Failed'}
    <span class="u-muted">–</span>
  {:else}
    <span class="hs-cpu">
      <span class="hs-cpu-bar"><i style:width="{h.cpu}%" class:is-hot={h.cpu >= 80}></i></span>
      <span>{h.cpu}&#160;%</span>
    </span>
  {/if}
{/snippet}

{#snippet stateCell(h: Host)}
  <Status tone={HOST_TONE[h.state]} busy={HOST_BUSY.has(h.state)}>{h.state}</Status>
{/snippet}

<div class="u-main-col">
  <PageHeader
    loading={!db.ready}
    title="Hosts"
    meta={[
      { value: db.siteHosts.filter((h) => h.state === 'Running').length, label: 'running' },
      ...(db.unhealthyHosts.length ? [{ value: db.unhealthyHosts.length, label: 'need attention', tone: 'warning' as const }] : []),
      { value: `${memUsed.toFixed(0)} / ${memMax} GB`, label: 'memory' }
    ]}
  >
    {#snippet actions()}
      {#if db.unhealthyHosts.length}
        <Button onclick={() => db.unhealthyHosts.forEach((h) => void api.host(h.id, 'heal'))}>
          Heal {db.unhealthyHosts.length === 1 ? db.unhealthyHosts[0]!.name : `${db.unhealthyHosts.length} hosts`}
        </Button>
      {/if}
      <Button variant="primary" icon="plus" shortcut="c" onclick={() => void goto('/compute/deploy')}>Deploy</Button>
    {/snippet}
  </PageHeader>

  <div class="u-main-body">
    <div class="u-toolbar">
      <Input icon="search" placeholder="Filter hosts" hotkey="/" bind:value={filter} />
      <MultiSelect placeholder="Tags" bind:value={tags} options={allTags} />
      <Segmented
        value={stateFilter}
        onchange={(v) => (stateFilter = v as typeof stateFilter)}
        items={[
          { value: 'all', label: 'All' },
          { value: 'running', label: 'Running' },
          { value: 'attention', label: 'Attention' },
          { value: 'stopped', label: 'Stopped' }
        ]}
      />
    </div>

    {#if db.ready && rows.length === 0}
      <EmptyState title="No host matches this filter.">
        {#snippet action()}
          <Button size="sm" onclick={() => ((filter = ''), (stateFilter = 'all'), (tags = []))}>Clear filter</Button>
        {/snippet}
      </EmptyState>
    {:else}
      <Table
        loading={!db.ready}
        {columns}
        {rows}
        rowKey={(h) => h.id}
        selected={selected?.id ?? null}
        defaultSort={{ key: 'cpu', dir: 'desc' }}
        onrowclick={(h) => setParam('host', selected?.id === h.id ? null : h.id)}
      >
        {#snippet rowActions(h)}
          {#if h.state === 'Stopped'}
            <Button size="sm" variant="ghost" icon="power" label="Start" onclick={() => void api.host(h.id, 'start')} />
          {:else if h.state === 'Degraded' || h.state === 'Failed'}
            <Button size="sm" variant="ghost" icon="refresh" label="Heal" onclick={() => void api.host(h.id, 'heal')} />
          {:else}
            <Button size="sm" variant="ghost" icon="terminal" label="Console" onclick={() => openConsole(h)} />
          {/if}
        {/snippet}
        {#snippet footer()}
          {#if rows.length < db.siteHosts.length}
            <span><b>{rows.length}</b> of {db.siteHosts.length} hosts match</span>
          {:else}
            <span><b>{rows.length}</b> hosts on {db.siteId}</span>
          {/if}
          <span class="u-spacer"></span>
          <span class="hs-keys"><Kbd combo="j" /><Kbd combo="k" /> move <Kbd combo="enter" /> open</span>
        {/snippet}
      </Table>
    {/if}
  </div>
</div>

{#if selected}
  <HostInspector host={selected} onconsole={openConsole} onclose={() => setParam('host', null)} />
{/if}

<ConsoleDialog bind:open={consoleOpen} host={consoleHost} />

<style>
  .hs-keys {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .hs-cpu {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    justify-content: flex-end;
    font-variant-numeric: tabular-nums;
  }
  .hs-cpu > span:last-child {
    width: 40px;
    text-align: right;
  }
  .hs-cpu-bar {
    width: 56px;
    height: 4px;
    border-radius: 2px;
    overflow: hidden;
    background: var(--data-track);
  }
  .hs-cpu-bar i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--data-1);
    transition: width var(--dur-4) var(--ease-out), background-color var(--dur-3) var(--ease-out);
  }
  .hs-cpu-bar i.is-hot {
    background: var(--warning);
  }
</style>
