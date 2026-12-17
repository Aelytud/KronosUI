<script lang="ts">
  import {
    Button,
    Callout,
    ConfirmDialog,
    EmptyState,
    Input,
    Icon,
    Inspector,
    KeyValue,
    PageHeader,
    PortMap,
    Progress,
    Section,
    Segmented,
    Status,
    Table,
    Timeline,
    type TableColumn
  } from '$lib';
  import { api, db } from '../../../demo/store.svelte.js';
  import { ago, rate, since, speed, when } from '../../../demo/format.js';
  import { DEVICE_BUSY, DEVICE_TONE, DEVICE_WORD } from '../../../demo/tones.js';
  import { param, setParam } from '../../../demo/url.js';
  import type { Device } from '../../../demo/types.js';

  let filter = $state('');
  let kind = $state<'all' | Device['kind']>('all');
  let port = $state<number | null>(null);
  let confirmRestart = $state(false);

  const selected = $derived(db.siteDevices.find((d) => d.id === param('device')) ?? null);
  const clientsOf = (d: Device) => db.siteClients.filter((c) => c.via === d.id).length;

  const rows = $derived(
    db.siteDevices.filter((d) => {
      if (kind !== 'all' && d.kind !== kind) return false;
      const q = filter.trim().toLowerCase();
      return !q || d.name.includes(q) || d.ip.includes(q) || d.model.toLowerCase().includes(q) || d.mac.includes(q);
    })
  );

  const outdated = $derived(db.siteDevices.filter((d) => d.firmware !== d.firmwareLatest));
  const selPort = $derived(selected?.ports.find((p) => p.idx === port) ?? null);

  $effect(() => {
    // Reset the port selection when another device is opened.
    void selected?.id;
    port = null;
  });

  const KIND: Record<Device['kind'], string> = { gateway: 'Gateway', switch: 'Switch', ap: 'Access point' };

  const columns: TableColumn<Device>[] = [
    { key: 'name', label: 'Name', sortable: true, render: nameCell },
    { key: 'model', label: 'Model', muted: true, sortable: true, optional: true },
    { key: 'ip', label: 'IP address', mono: true },
    { key: 'clients', label: 'Clients', num: true, sortable: true, sortValue: (d) => clientsOf(d), text: (d) => clientsOf(d) || '–' },
    { key: 'rxMbps', label: 'Throughput', num: true, sortable: true, sortValue: (d) => d.rxMbps + d.txMbps, text: (d) => (d.state === 'online' ? rate(d.rxMbps + d.txMbps) : '–') },
    { key: 'firmware', label: 'Firmware', mono: true, render: fwCell },
    { key: 'bootedAt', label: 'Uptime', num: true, optional: true, text: (d) => since(d.bootedAt, db.now()) },
    { key: 'state', label: 'Status', width: 120, live: true, render: stateCell }
  ];

  function portLabel(peer: string | null): string {
    if (!peer) return '';
    return db.clients.find((c) => c.mac === peer)?.name ?? peer;
  }
</script>

{#snippet nameCell(d: Device)}
  <span class="u-name">{d.name}</span>
{/snippet}

{#snippet fwCell(d: Device)}
  {#if d.firmware !== d.firmwareLatest}
    <span class="dev-fw">{d.firmware}<span class="u-cell-tag is-info"><Icon name="arrow-up" /><span>{d.firmwareLatest}</span></span></span>
  {:else}
    {d.firmware}
  {/if}
{/snippet}

{#snippet stateCell(d: Device)}
  <Status tone={DEVICE_TONE[d.state]} busy={DEVICE_BUSY.has(d.state)}>{DEVICE_WORD[d.state]}</Status>
{/snippet}

<div class="u-main-col">
  <PageHeader
    loading={!db.ready}
    title="Devices"
    meta={[
      { value: db.siteDevices.filter((d) => d.state === 'online').length, label: 'online' },
      ...(db.offlineDevices.length ? [{ value: db.offlineDevices.length, label: 'offline', tone: 'danger' as const }] : []),
      ...(outdated.length ? [{ value: outdated.length, label: 'updates available' }] : [])
    ]}
  >
    {#snippet actions()}
      {#if outdated.length}
        <Button onclick={() => outdated.forEach((d) => void api.device(d.id, 'upgrade'))}>
          Update {outdated.length === 1 ? outdated[0]!.name : `${outdated.length} devices`}
        </Button>
      {/if}
    {/snippet}
  </PageHeader>

  <div class="u-main-body">
    {#each db.offlineDevices as d (d.id)}
      <Callout tone="danger" word={d.name}>
        Offline {ago(d.events[0]?.time, db.now())}. Its uplink is {d.uplink?.replace(':', ' port ')}.
        {#snippet action()}
          <Button size="sm" onclick={() => void api.device(d.id, 'power-cycle')}>Power-cycle port</Button>
        {/snippet}
      </Callout>
    {/each}

    <div class="u-toolbar">
      <Input icon="search" placeholder="Filter devices" hotkey="/" bind:value={filter} />
      <Segmented
        value={kind}
        onchange={(v) => (kind = v as typeof kind)}
        items={[
          { value: 'all', label: 'All' },
          { value: 'gateway', label: 'Gateways' },
          { value: 'switch', label: 'Switches' },
          { value: 'ap', label: 'Access points' }
        ]}
      />
    </div>

    {#if db.ready && rows.length === 0}
      <EmptyState title="No device matches this filter.">
        {#snippet action()}
          <Button size="sm" onclick={() => ((filter = ''), (kind = 'all'))}>Clear filter</Button>
        {/snippet}
      </EmptyState>
    {:else}
      <Table
        loading={!db.ready}
        {columns}
        {rows}
        rowKey={(d) => d.id}
        selected={selected?.id ?? null}
        onrowclick={(d) => setParam('device', selected?.id === d.id ? null : d.id)}
      >
        {#snippet footer()}
          <span><b>{rows.length}</b> of {db.siteDevices.length} devices</span>
          <span>·</span>
          <span>{db.siteClients.length} clients connected</span>
        {/snippet}
      </Table>
    {/if}
  </div>
</div>

{#if selected}
  {@const d = selected}
  <Inspector title={d.name} subtitle="{d.model} · {d.ip}" onclose={() => setParam('device', null)}>
    {#snippet status()}
      <Status tone={DEVICE_TONE[d.state]} busy={DEVICE_BUSY.has(d.state)}>{DEVICE_WORD[d.state]}</Status>
    {/snippet}
    {#snippet actions()}
      {#if d.state === 'offline'}
        <Button size="sm" variant="primary" icon="power" onclick={() => void api.device(d.id, 'power-cycle')}>Power-cycle</Button>
      {:else}
        {#if d.firmware !== d.firmwareLatest}
          <Button size="sm" variant="primary" disabled={d.state !== 'online'} onclick={() => void api.device(d.id, 'upgrade')}>
            Update to {d.firmwareLatest}
          </Button>
        {/if}
        <Button size="sm" icon="refresh" disabled={d.state !== 'online'} onclick={() => (confirmRestart = true)}>Restart</Button>
        <Button size="sm" disabled={d.state !== 'online'} onclick={() => void api.device(d.id, 'locate')}>Locate</Button>
      {/if}
    {/snippet}

    <Section title="Overview">
      <KeyValue
        items={[
          { label: 'Type', value: KIND[d.kind] },
          { label: 'MAC', value: d.mac, mono: true, copy: true },
          { label: 'Uplink', value: d.uplink ? d.uplink.replace(':', ' port ') : 'WAN', mono: true },
          { label: 'Firmware', value: d.firmware, mono: true },
          { label: 'Uptime', value: since(d.bootedAt, db.now()) },
          ...(d.tempC !== null ? [{ label: 'Temperature', value: `${d.tempC} °C` }] : [])
        ]}
      />
    </Section>

    {#if d.state === 'online'}
      <Section title="Load">
        <Progress label="CPU" meta="{d.cpu} %" value={d.cpu} live />
        <Progress label="Memory" meta="{d.mem} %" value={d.mem} />
        <KeyValue
          items={[
            { label: 'Download', value: rate(d.rxMbps) },
            { label: 'Upload', value: rate(d.txMbps) }
          ]}
        />
      </Section>
    {/if}

    {#if d.ports.length > 0}
      <Section title="Ports">
        <PortMap
          label="Ports of {d.name}"
          selected={port}
          onselect={(i) => (port = port === i ? null : i)}
          ports={d.ports.map((p) => ({
            idx: p.idx,
            label: portLabel(p.peer) || p.name,
            up: p.up,
            speed: p.speed,
            poe: p.poe,
            tone: !p.up && p.name.startsWith('ap-') ? 'danger' : undefined
          }))}
        />
        {#if selPort}
          <KeyValue
            items={[
              { label: 'Port', value: `${selPort.idx}, ${selPort.name}` },
              { label: 'Connected', value: portLabel(selPort.peer) || '–', mono: true },
              { label: 'Link', value: selPort.up ? speed(selPort.speed) : 'down' },
              { label: 'VLAN', value: selPort.vlan, mono: true },
              ...(selPort.poe !== null ? [{ label: 'PoE', value: `${selPort.poe.toFixed(1)} W` }] : []),
              ...(selPort.up ? [{ label: 'Traffic', value: `${rate(selPort.rxMbps)} in, ${rate(selPort.txMbps)} out` }] : [])
            ]}
          />
          <div class="dev-port-actions">
            {#if selPort.up}
              <Button size="sm" variant="danger" onclick={() => void api.port(d.id, selPort.idx, 'disable')}>Disable port</Button>
            {:else}
              <Button size="sm" onclick={() => void api.port(d.id, selPort.idx, 'enable')}>Enable port</Button>
            {/if}
            {#if selPort.poe !== null}
              <Button size="sm" onclick={() => void api.port(d.id, selPort.idx, 'poe-cycle')}>Cycle PoE</Button>
            {/if}
          </div>
        {:else}
          <p class="dev-hint">Select a port for its link, VLAN and PoE.</p>
        {/if}
      </Section>
    {/if}

    {#if d.radios}
      <Section title="Radios">
        {#each d.radios as r (r.band)}
          <Progress label="{r.band}, channel {r.channel}, {r.widthMhz} MHz" meta="{r.util} % busy" value={r.util} />
        {/each}
      </Section>
    {/if}

    {#if d.events.length}
      <Section title="Activity">
        <Timeline dense items={d.events.map((e) => ({ ...e, time: when(e.time, db.now()) }))} />
      </Section>
    {/if}
  </Inspector>

  <ConfirmDialog
    bind:open={confirmRestart}
    title="Restart {d.name}"
    description="{clientsOf(d) || 'No'} clients lose their connection for about a minute while {d.name} restarts."
    confirmLabel="Restart device"
    onconfirm={() => {
      confirmRestart = false;
      void api.device(d.id, 'restart');
    }}
  />
{/if}

<style>
  .dev-fw {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
  .dev-hint {
    margin: 0;
    font-size: 13px;
    color: var(--ink-muted);
  }
  .dev-port-actions {
    display: flex;
    gap: var(--space-2);
  }
</style>
