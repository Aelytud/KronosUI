<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    Button,
    Dropdown,
    EmptyState,
    Input,
    LoadingBar,
    MultiSelect,
    PageHeader,
    Pagination,
    Segmented,
    Status,
    Table,
    registerHotkey,
    type TableColumn,
    type Tone
  } from '$lib';
  import ConsoleDialog from '../ConsoleDialog.svelte';
  import HostInspector from '../HostInspector.svelte';
  import {
    getBackend,
    healHost,
    injectFault,
    rebootHost,
    startHost,
    type HostItem,
    type HostState
  } from '../mock-backend.svelte.js';

  const backend = getBackend();

  let filter = $state('');
  let stateFilter = $state<'All' | HostState>('All');
  let tagFilter = $state<string[]>([]);
  let currentPage = $state(1);
  const pageSize = 7;

  let consoleOpen = $state(false);
  let consoleHost = $state<HostItem | null>(null);

  const TONE: Record<HostState, Tone | undefined> = {
    Running: 'success',
    Degraded: 'warning',
    Failed: 'danger',
    Stopped: undefined,
    Booting: 'info',
    Stopping: 'warning',
    Reconciling: 'info'
  };

  const allTags = $derived.by(() => {
    const set = new Set<string>();
    for (const h of backend.hosts) {
      for (const t of h.tags) set.add(t);
    }
    return Array.from(set).sort().map((t) => ({ value: t, label: t }));
  });

  const filteredHosts = $derived.by(() => {
    const q = filter.trim().toLowerCase();
    return backend.hosts.filter((h) => {
      if (stateFilter !== 'All' && h.state !== stateFilter) return false;
      if (tagFilter.length > 0 && !tagFilter.some((t) => h.tags.includes(t))) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.ip.includes(q) ||
        h.node.toLowerCase().includes(q) ||
        String(h.id).includes(q)
      );
    });
  });

  const safePage = $derived(
    Math.min(currentPage, Math.max(1, Math.ceil(filteredHosts.length / pageSize)))
  );
  const pagedHosts = $derived(
    filteredHosts.slice((safePage - 1) * pageSize, safePage * pageSize)
  );

  // Keyboard navigation j/k through visible rows
  $effect(() => {
    const offDown = registerHotkey(
      'j',
      () => {
        if (pagedHosts.length === 0) return;
        const idx = pagedHosts.findIndex((h) => h.id === backend.selectedHost.id);
        const next = pagedHosts[(idx + 1) % pagedHosts.length];
        if (next) backend.selectedHostId = next.id;
      },
      { label: 'Next host', group: 'List' }
    );
    const offUp = registerHotkey(
      'k',
      () => {
        if (pagedHosts.length === 0) return;
        const idx = pagedHosts.findIndex((h) => h.id === backend.selectedHost.id);
        const prev = pagedHosts[(idx - 1 + pagedHosts.length) % pagedHosts.length];
        if (prev) backend.selectedHostId = prev.id;
      },
      { label: 'Previous host', group: 'List' }
    );
    return () => {
      offDown();
      offUp();
    };
  });

  const columns: TableColumn<HostItem>[] = [
    { key: 'name', label: 'Name', sortable: true, render: nameCell },
    { key: 'id', label: 'ID', mono: true, muted: true, width: 64, sortable: true },
    { key: 'kind', label: 'Type', muted: true, width: 56 },
    { key: 'node', label: 'Node', mono: true, muted: true, sortable: true },
    { key: 'ip', label: 'Address', mono: true, muted: true },
    {
      key: 'cpu',
      label: 'CPU',
      num: true,
      sortable: true,
      text: (r) => (r.state === 'Stopped' ? '–' : `${r.cpu} %`)
    },
    {
      key: 'memUsed',
      label: 'Memory',
      num: true,
      sortable: true,
      text: (r) => `${r.memUsed.toFixed(1)} / ${r.memMax} GB`
    },
    { key: 'state', label: 'State', width: 112, render: stateCell }
  ];

  function openConsole(host: HostItem): void {
    consoleHost = host;
    consoleOpen = true;
  }
</script>

{#snippet nameCell(r: HostItem)}
  <span class="u-name">{r.name}</span>
{/snippet}

{#snippet stateCell(r: HostItem)}
  <Status tone={TONE[r.state]}>{r.state}</Status>
{/snippet}

<div class="u-main-col">
  <PageHeader
    breadcrumbs={[{ label: backend.cluster.name }, { label: 'Hosts' }]}
    title="Hosts & workloads"
    meta={[
      { value: backend.hosts.length, label: 'total' },
      { value: backend.runningCount, label: 'running', tone: 'success' },
      ...(backend.degradedCount > 0
        ? [{ value: backend.degradedCount, label: 'attention', tone: 'warning' as const }]
        : [])
    ]}
  >
    {#snippet actions()}
      <Button variant="primary" icon="plus" shortcut="c" onclick={() => void goto('/deploy')}>
        Deploy workload
      </Button>
    {/snippet}
  </PageHeader>

  {#if backend.isBusy}
    <LoadingBar label="Reconciling host state" />
  {/if}

  <div class="u-main-body">
    <div class="u-toolbar">
      <Input icon="search" placeholder="Filter hosts" hotkey="/" bind:value={filter} />
      <MultiSelect placeholder="Tags" bind:value={tagFilter} options={allTags} />
      <Segmented
        value={stateFilter}
        onchange={(v) => {
          stateFilter = v as 'All' | HostState;
          currentPage = 1;
        }}
        items={[
          { value: 'All', label: 'All' },
          { value: 'Running', label: 'Running' },
          { value: 'Degraded', label: 'Degraded' },
          { value: 'Stopped', label: 'Stopped' }
        ]}
      />
      <Dropdown
        items={[
          {
            label: 'Heal all degraded',
            onSelect: () => {
              for (const h of backend.hosts) {
                if (h.state === 'Degraded' || h.state === 'Failed') healHost(h.id);
              }
            }
          },
          {
            label: 'Inject fault on selected',
            danger: true,
            onSelect: () => injectFault(backend.selectedHost.id)
          }
        ]}
      >
        {#snippet trigger({ toggle })}
          <Button size="sm" variant="ghost" icon="more" onclick={toggle}>Actions</Button>
        {/snippet}
      </Dropdown>
      <span class="u-spacer"></span>
      <span class="u-muted" style:font-size="13px">{filteredHosts.length} matching</span>
    </div>

    {#if filteredHosts.length === 0}
      <EmptyState
        title="No hosts match this filter."
        description="Reset filters or deploy a new workload to this cluster."
        backdrop="contours"
      >
        {#snippet action()}
          <Button
            size="sm"
            variant="secondary"
            onclick={() => {
              filter = '';
              stateFilter = 'All';
              tagFilter = [];
            }}
          >
            Reset filters
          </Button>
        {/snippet}
      </EmptyState>
    {:else}
      <Table
        {columns}
        rows={pagedHosts}
        selected={backend.selectedHost.id}
        defaultSort={{ key: 'cpu', dir: 'desc' }}
        onrowclick={(r) => (backend.selectedHostId = r.id)}
      >
        {#snippet rowActions(r)}
          {#if r.state === 'Stopped'}
            <Button size="sm" variant="ghost" icon="power" label="Start" onclick={() => startHost(r.id)} />
          {:else if r.state === 'Degraded' || r.state === 'Failed'}
            <Button size="sm" variant="ghost" icon="refresh" label="Heal" onclick={() => healHost(r.id)} />
          {:else}
            <Button size="sm" variant="ghost" icon="terminal" label="Console" onclick={() => openConsole(r)} />
          {/if}
        {/snippet}
      </Table>

      <Pagination total={filteredHosts.length} size={pageSize} bind:page={currentPage} />
    {/if}
  </div>
</div>

{#if backend.hosts.length > 0}
  <HostInspector host={backend.selectedHost} onconsole={openConsole} />
{/if}

<ConsoleDialog bind:open={consoleOpen} host={consoleHost} />
