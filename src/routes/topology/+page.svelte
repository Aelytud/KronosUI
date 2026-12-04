<script lang="ts">
  import { LoadingBar, PageHeader, Topology, TopologyNode, type Tone } from '$lib';
  import ConsoleDialog from '../ConsoleDialog.svelte';
  import HostInspector from '../HostInspector.svelte';
  import { getBackend, type HostItem, type HostState } from '../mock-backend.svelte.js';

  const backend = getBackend();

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

  function openConsole(host: HostItem): void {
    consoleHost = host;
    consoleOpen = true;
  }
</script>

<div class="u-main-col">
  <PageHeader
    breadcrumbs={[{ label: backend.cluster.name }, { label: 'Topology' }]}
    title="Network topology"
    description="Live L2/L3 mesh across edge gateways, control plane, storage, and compute nodes."
  />

  {#if backend.isBusy}
    <LoadingBar label="Updating link states" />
  {/if}

  <div class="u-main-body">
    <Topology
      width={840}
      height={395}
      links={backend.topoLinks}
      zones={backend.topoZones}
      activeNodeId={backend.selectedHost.name}
    >
      {#each backend.hosts as host (host.id)}
        <TopologyNode
          x={host.x}
          y={host.y}
          id={host.name}
          name={host.name}
          kind={host.topoKind}
          addr={host.ip}
          facts={host.facts}
          selected={host.id === backend.selectedHost.id}
          status={{ tone: TONE[host.state], label: host.state }}
          meters={[
            { label: 'CPU', value: host.cpu },
            { label: 'RAM', value: Math.round((host.memUsed / (host.memMax || 1)) * 100) }
          ]}
          onclick={() => (backend.selectedHostId = host.id)}
        />
      {/each}
    </Topology>
  </div>
</div>

{#if backend.hosts.length > 0}
  <HostInspector host={backend.selectedHost} onconsole={openConsole} />
{/if}

<ConsoleDialog bind:open={consoleOpen} host={consoleHost} />
