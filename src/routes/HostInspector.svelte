<script lang="ts">
  import {
    Accordion,
    Button,
    Callout,
    ConfirmDialog,
    CopyValue,
    Inspector,
    KeyValue,
    Progress,
    Section,
    Status,
    Timeline,
    type Tone
  } from '$lib';
  import {
    deleteHost,
    healHost,
    injectFault,
    rebootHost,
    shutdownHost,
    startHost,
    type HostItem,
    type HostState
  } from './mock-backend.svelte.js';

  interface Props {
    host: HostItem;
    onconsole: (host: HostItem) => void;
  }

  let { host, onconsole }: Props = $props();

  let confirmShutdownOpen = $state(false);
  let confirmDeleteOpen = $state(false);

  const TONE: Record<HostState, Tone | undefined> = {
    Running: 'success',
    Degraded: 'warning',
    Failed: 'danger',
    Stopped: undefined,
    Booting: 'info',
    Stopping: 'warning',
    Reconciling: 'info'
  };

  const isTransitioning = $derived(
    host.state === 'Booting' || host.state === 'Stopping' || host.state === 'Reconciling'
  );
</script>

<Inspector
  title={host.name}
  subtitle="{host.kind} {host.id} · {host.node} · {host.ip}"
>
  {#snippet status()}
    <Status tone={TONE[host.state]}>{host.state}</Status>
  {/snippet}

  {#snippet actions()}
    <Button size="sm" icon="terminal" onclick={() => onconsole(host)}>
      Console
    </Button>

    {#if host.state === 'Stopped'}
      <Button size="sm" variant="primary" icon="power" onclick={() => startHost(host.id)}>
        Start
      </Button>
    {:else if host.state === 'Degraded' || host.state === 'Failed'}
      <Button
        size="sm"
        variant="primary"
        icon="refresh"
        disabled={isTransitioning}
        onclick={() => healHost(host.id)}
      >
        Heal
      </Button>
      <Button
        size="sm"
        disabled={isTransitioning}
        onclick={() => (confirmShutdownOpen = true)}
      >
        Shutdown
      </Button>
    {:else}
      <Button
        size="sm"
        icon="refresh"
        disabled={isTransitioning}
        onclick={() => rebootHost(host.id)}
      >
        Reboot
      </Button>
      <Button
        size="sm"
        disabled={isTransitioning}
        onclick={() => (confirmShutdownOpen = true)}
      >
        Shutdown
      </Button>
    {/if}
  {/snippet}

  {#if host.state === 'Degraded' || host.state === 'Failed'}
    <Callout tone={host.state === 'Failed' ? 'danger' : 'warning'} word={host.state}>
      {host.facts}. Use <b>Heal</b> to reconcile or open <b>Console</b>.
    </Callout>
  {:else if host.state === 'Stopped'}
    <Callout tone="info" word="Offline">
      {host.facts}. Click <b>Start</b> to boot this {host.kind}.
    </Callout>
  {/if}

  <Section title="Resources">
    <Progress label="CPU" meta="{host.cpu} % of 4 cores" value={host.cpu} live />
    <Progress
      label="Memory"
      meta="{host.memUsed.toFixed(1)} / {host.memMax} GB"
      value={host.memUsed}
      max={host.memMax}
      live
    />
    <Progress
      label="Disk"
      meta="{host.diskUsed} / {host.diskMax} GB"
      value={host.diskUsed}
      max={host.diskMax}
    />
  </Section>

  <Section title="Details">
    <KeyValue
      items={[
        { label: 'Node', value: host.node, mono: true },
        { label: 'Address', value: host.ip, mono: true, copy: true },
        { label: 'Uptime', value: host.uptime },
        { label: 'Tags', value: host.tags.join(', '), mono: true }
      ]}
    />
    <CopyValue value="ssh root@{host.ip}" />
  </Section>

  <Section title="Activity">
    <Timeline dense items={host.events} />
  </Section>

  <Section title="Operations">
    <Accordion
      items={[
        {
          title: 'Fault simulation',
          meta: 'testing',
          content: 'Inject a temporary degradation to verify alerting across the StatusLine, IconRail, and Topology.'
        },
        {
          title: 'Decommission',
          meta: 'destructive',
          content: 'Permanently removes this workload and releases its IP lease.'
        }
      ]}
    />
    <div class="flex items-center gap-2">
      {#if host.state === 'Running'}
        <Button size="sm" variant="secondary" onclick={() => injectFault(host.id)}>
          Inject fault
        </Button>
      {/if}
      <Button size="sm" variant="danger" icon="trash" onclick={() => (confirmDeleteOpen = true)}>
        Delete
      </Button>
    </div>
  </Section>
</Inspector>

<ConfirmDialog
  bind:open={confirmShutdownOpen}
  title="Shutdown {host.name}"
  description="Drains active sessions and powers off {host.name} ({host.ip})."
  confirmLabel="Shutdown host"
  tone="danger"
  onconfirm={() => {
    confirmShutdownOpen = false;
    shutdownHost(host.id);
  }}
/>

<ConfirmDialog
  bind:open={confirmDeleteOpen}
  title="Delete {host.name}"
  description="Permanently removes {host.name} from the cluster inventory."
  confirmLabel="Delete workload"
  tone="danger"
  onconfirm={() => {
    confirmDeleteOpen = false;
    deleteHost(host.id);
  }}
/>
