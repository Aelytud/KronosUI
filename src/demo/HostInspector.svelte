<script lang="ts">
  import {
    Button,
    Callout,
    ConfirmDialog,
    CopyValue,
    Dropdown,
    Inspector,
    KeyValue,
    Progress,
    Section,
    Status,
    Timeline
  } from '$lib';
  import { api, db } from './store.svelte.js';
  import { since, when } from './format.js';
  import { HOST_BUSY, HOST_TONE } from './tones.js';
  import type { Host } from './types.js';

  interface Props {
    host: Host;
    onconsole: (host: Host) => void;
    onclose?: () => void;
  }

  let { host, onconsole, onclose }: Props = $props();

  let confirmStop = $state(false);
  let confirmDelete = $state(false);

  const busy = $derived(['Booting', 'Stopping', 'Reconciling'].includes(host.state));
  const unhealthy = $derived(host.state === 'Degraded' || host.state === 'Failed');
  const on = $derived(host.state !== 'Stopped' && host.state !== 'Failed');
</script>

<Inspector title={host.name} subtitle="{host.kind} {host.id} · {host.node} · {host.ip}" {onclose}>
  {#snippet status()}
    <Status tone={HOST_TONE[host.state]} busy={HOST_BUSY.has(host.state)}>{host.state}</Status>
  {/snippet}

  {#snippet actions()}
    {#if host.state === 'Stopped'}
      <Button size="sm" variant="primary" icon="power" onclick={() => void api.host(host.id, 'start')}>Start</Button>
    {:else if unhealthy}
      <Button size="sm" variant="primary" icon="refresh" disabled={busy} onclick={() => void api.host(host.id, 'heal')}>Heal</Button>
    {/if}
    <Button size="sm" icon="terminal" disabled={!on} onclick={() => onconsole(host)}>Console</Button>
    <Dropdown
      align="end"
      items={[
        { label: 'Reboot', disabled: busy || !on, onSelect: () => void api.host(host.id, 'reboot') },
        { label: 'Shut down', disabled: busy || !on, onSelect: () => (confirmStop = true) },
        ...(host.state === 'Running'
          ? [{ label: 'Inject fault', hint: 'demo', onSelect: () => void api.host(host.id, 'fault') }]
          : []),
        { separator: true },
        { label: 'Delete…', danger: true, onSelect: () => (confirmDelete = true) }
      ]}
    >
      {#snippet trigger({ toggle })}
        <Button size="sm" variant="ghost" icon="more" label="More actions" onclick={toggle} />
      {/snippet}
    </Dropdown>
  {/snippet}

  {#if unhealthy}
    <Callout tone={host.state === 'Failed' ? 'danger' : 'warning'} word={host.state}>
      {host.facts}.
    </Callout>
  {:else if busy}
    <Callout tone="info" word={host.state}>{host.facts}.</Callout>
  {/if}

  <Section title="Resources">
    <Progress label="CPU" meta="{on ? host.cpu : 0} % of {host.cores} cores" value={on ? host.cpu : 0} live />
    <Progress label="Memory" meta="{host.memUsed.toFixed(1)} / {host.memMax} GB" value={host.memUsed} max={host.memMax} live />
    <Progress label="Disk" meta="{host.diskUsed} / {host.diskMax} GB" value={host.diskUsed} max={host.diskMax} />
  </Section>

  <Section title="Details">
    <KeyValue
      items={[
        { label: 'Node', value: host.node, mono: true },
        { label: 'Address', value: host.ip, mono: true, copy: true },
        { label: 'Uptime', value: since(host.bootedAt, db.now()) },
        { label: 'Tags', value: host.tags.join(', '), mono: true }
      ]}
    />
    <CopyValue value="ssh root@{host.ip}" />
  </Section>

  <Section title="Activity">
    <Timeline
      dense
      items={host.events.map((e) => ({ ...e, time: when(e.time, db.now()), live: e === host.events[0] && busy }))}
    />
  </Section>
</Inspector>

<ConfirmDialog
  bind:open={confirmStop}
  title="Shut down {host.name}"
  description="Drains active sessions and powers off {host.name} ({host.ip})."
  confirmLabel="Shut down"
  tone="danger"
  onconfirm={() => {
    confirmStop = false;
    void api.host(host.id, 'stop');
  }}
/>

<ConfirmDialog
  bind:open={confirmDelete}
  title="Delete {host.name}"
  description="Removes {host.name} and its disks from {host.node}. This cannot be undone."
  confirmLabel="Delete {host.kind}"
  tone="danger"
  onconfirm={() => {
    confirmDelete = false;
    void api.deleteHost(host.id);
    onclose?.();
  }}
/>
