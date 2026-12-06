<script lang="ts">
  import {
    Button,
    ConfirmDialog,
    EmptyState,
    Icon,
    Input,
    Inspector,
    KeyValue,
    PageHeader,
    Section,
    Segmented,
    Select,
    SignalBars,
    Status,
    Table,
    type TableColumn
  } from '$lib';
  import { api, db } from '../../../../demo/store.svelte.js';
  import { gb, rate, since } from '../../../../demo/format.js';
  import { signalWord } from '../../../../demo/tones.js';
  import { param, setParam } from '../../../../demo/url.js';
  import type { Client } from '../../../../demo/types.js';

  let filter = $state('');
  let link = $state<'all' | 'wired' | 'wireless' | 'blocked'>('all');
  let network = $state('all');
  let confirmBlock = $state(false);
  let rename = $state('');

  const selected = $derived(db.siteClients.find((c) => c.mac === param('client')) ?? null);
  $effect(() => {
    rename = selected?.name ?? '';
  });

  const netName = (id: string) => db.networks.find((n) => n.id === id)?.name ?? id;

  const rows = $derived(
    db.siteClients.filter((c) => {
      if (link === 'wired' && !c.wired) return false;
      if (link === 'wireless' && c.wired) return false;
      if (link === 'blocked' && !c.blocked) return false;
      if (network !== 'all' && c.network !== network) return false;
      const q = filter.trim().toLowerCase();
      return !q || c.name.toLowerCase().includes(q) || c.ip.includes(q) || c.mac.includes(q) || c.vendor.toLowerCase().includes(q);
    })
  );

  const wireless = $derived(db.siteClients.filter((c) => !c.wired));
  const poor = $derived(wireless.filter((c) => (c.signal ?? 0) < -75));
  const blocked = $derived(db.siteClients.filter((c) => c.blocked));

  const columns: TableColumn<Client>[] = [
    { key: 'name', label: 'Name', sortable: true, render: nameCell },
    { key: 'ip', label: 'IP address', mono: true, sortable: true, sortValue: (c) => c.ip.split('.').map((n) => n.padStart(3, '0')).join('.') },
    { key: 'network', label: 'Network', sortable: true, text: (c) => netName(c.network), render: netCell },
    { key: 'via', label: 'Connection', optional: true, render: viaCell },
    { key: 'signal', label: 'Signal', sortable: true, sortValue: (c) => c.signal ?? 0, render: signalCell },
    { key: 'rxMbps', label: 'Down', num: true, sortable: true, text: (c) => (c.blocked ? '–' : rate(c.rxMbps)) },
    { key: 'txMbps', label: 'Up', num: true, sortable: true, text: (c) => (c.blocked ? '–' : rate(c.txMbps)) },
    { key: 'rxTotalGb', label: 'Total', num: true, sortable: true, optional: true, sortValue: (c) => c.rxTotalGb + c.txTotalGb, text: (c) => gb(c.rxTotalGb + c.txTotalGb) }
  ];
</script>

{#snippet nameCell(c: Client)}
  <span class="cl-name">
    <span class="u-name">{c.name}</span>
    <span class="cl-vendor">{c.vendor}</span>
  </span>
{/snippet}

{#snippet netCell(c: Client)}
  <span class="u-cell-tag"><Icon name="network" /><span>{netName(c.network)}</span></span>
{/snippet}

{#snippet viaCell(c: Client)}
  <span class="u-mono u-muted">{c.wired ? `${c.via} port ${c.port}` : `${c.via} ${c.band}`}</span>
{/snippet}

{#snippet signalCell(c: Client)}
  {#if c.blocked}
    <Status tone="danger">Blocked</Status>
  {:else if c.wired}
    <span class="u-muted">Wired</span>
  {:else if c.signal !== undefined}
    <SignalBars dbm={c.signal} />
  {/if}
{/snippet}

<div class="u-main-col">
  <PageHeader
    loading={!db.ready}
    title="Clients"
    meta={[
      { value: db.siteClients.length - wireless.length, label: 'wired' },
      { value: wireless.length, label: 'wireless' },
      ...(poor.length ? [{ value: poor.length, label: 'poor signal', tone: 'warning' as const }] : []),
      ...(blocked.length ? [{ value: blocked.length, label: 'blocked', tone: 'danger' as const }] : [])
    ]}
  />

  <div class="u-main-body">
    <div class="u-toolbar">
      <Input icon="search" placeholder="Name, IP or MAC" hotkey="/" bind:value={filter} />
      <Segmented
        value={link}
        onchange={(v) => (link = v as typeof link)}
        items={[
          { value: 'all', label: 'All' },
          { value: 'wired', label: 'Wired' },
          { value: 'wireless', label: 'Wireless' },
          { value: 'blocked', label: 'Blocked' }
        ]}
      />
      <Select
        value={network}
        onchange={(v) => (network = v)}
        options={[{ value: 'all', label: 'All networks' }, ...db.siteNetworks.map((n) => ({ value: n.id, label: n.name, hint: `VLAN ${n.vlan}` }))]}
      />
      <span class="u-spacer"></span>
      <span class="cl-count">{rows.length} of {db.siteClients.length}</span>
    </div>

    {#if db.ready && rows.length === 0}
      <EmptyState title="No client matches this filter.">
        {#snippet action()}
          <Button size="sm" onclick={() => ((filter = ''), (link = 'all'), (network = 'all'))}>Clear filter</Button>
        {/snippet}
      </EmptyState>
    {:else}
      <Table
        loading={!db.ready}
        {columns}
        {rows}
        rowKey={(c) => c.mac}
        defaultSort={{ key: 'rxMbps', dir: 'desc' }}
        selected={selected?.mac ?? null}
        onrowclick={(c) => setParam('client', selected?.mac === c.mac ? null : c.mac)}
      />
    {/if}
  </div>
</div>

{#if selected}
  {@const c = selected}
  <Inspector title={c.name} subtitle="{c.ip} · {c.mac}" onclose={() => setParam('client', null)}>
    {#snippet status()}
      {#if c.blocked}
        <Status tone="danger">Blocked</Status>
      {:else}
        <Status tone="success">Connected</Status>
      {/if}
    {/snippet}
    {#snippet actions()}
      {#if c.blocked}
        <Button size="sm" variant="primary" onclick={() => void api.client(c.mac, 'unblock')}>Unblock</Button>
      {:else}
        <Button size="sm" onclick={() => void api.client(c.mac, 'reconnect')}>Reconnect</Button>
        <Button size="sm" variant="danger" onclick={() => (confirmBlock = true)}>Block</Button>
      {/if}
    {/snippet}

    <Section title="Connection">
      <KeyValue
        items={[
          { label: 'Network', value: `${netName(c.network)}, VLAN ${db.networks.find((n) => n.id === c.network)?.vlan ?? '–'}` },
          { label: c.wired ? 'Switch' : 'Access point', value: c.wired ? `${c.via} port ${c.port}` : c.via, mono: true },
          ...(c.wired ? [] : [
            { label: 'SSID', value: c.ssid ?? '–', mono: true },
            { label: 'Band', value: c.band ?? '–' },
            { label: 'Signal', value: `${c.signal} dBm, ${signalWord(c.signal).toLowerCase()}` }
          ]),
          { label: 'Connected for', value: since(c.connectedAt, db.now()) }
        ]}
      />
    </Section>

    <Section title="Traffic">
      <KeyValue
        items={[
          { label: 'Download now', value: rate(c.rxMbps) },
          { label: 'Upload now', value: rate(c.txMbps) },
          { label: 'Downloaded', value: gb(c.rxTotalGb) },
          { label: 'Uploaded', value: gb(c.txTotalGb) }
        ]}
      />
    </Section>

    <Section title="Device">
      <KeyValue items={[{ label: 'Vendor', value: c.vendor }, { label: 'Type', value: c.type }]} />
      <form
        class="cl-rename"
        onsubmit={(e) => {
          e.preventDefault();
          if (rename.trim() && rename !== c.name) void api.renameClient(c.mac, rename);
        }}
      >
        <Input label="Alias" bind:value={rename} mono />
        <Button size="sm" type="submit" disabled={!rename.trim() || rename === c.name}>Save</Button>
      </form>
    </Section>
  </Inspector>

  <ConfirmDialog
    bind:open={confirmBlock}
    title="Block {c.name}"
    description="{c.name} is disconnected now and cannot join any network on {db.siteId} until you unblock it."
    confirmLabel="Block client"
    tone="danger"
    onconfirm={() => {
      confirmBlock = false;
      void api.client(c.mac, 'block');
    }}
  />
{/if}

<style>
  .cl-name {
    display: flex;
    flex-direction: column;
    gap: 1px;
    line-height: 18px;
  }
  .cl-vendor {
    font-size: 12px;
    line-height: 16px;
    color: var(--ink-muted);
  }
  .cl-count {
    font-size: 13px;
    color: var(--ink-muted);
  }
  .cl-rename {
    display: flex;
    align-items: flex-end;
    gap: var(--space-2);
  }
  .cl-rename :global(.u-field) {
    flex: 1;
  }
</style>
