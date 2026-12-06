<script lang="ts">
  import {
    Button,
    CodeBlock,
    Dropdown,
    EmptyState,
    Input,
    Inspector,
    KeyValue,
    PageHeader,
    Section,
    Segmented,
    Status,
    Table,
    Timeline,
    type TableColumn
  } from '$lib';
  import { api, db } from '../../../demo/store.svelte.js';
  import { ago, since, when } from '../../../demo/format.js';
  import { ALERT_TONE, ALERT_WORD, SEVERITY_TONE, alertTone } from '../../../demo/tones.js';
  import { param, setParam } from '../../../demo/url.js';
  import type { AlertRule } from '../../../demo/types.js';

  let stateFilter = $state<'active' | 'all' | 'silenced'>('active');
  let filter = $state('');

  const ORDER: Record<AlertRule['state'], number> = { firing: 0, pending: 1, silenced: 2, normal: 3 };
  const SEV: Record<AlertRule['severity'], number> = { critical: 0, warning: 1, info: 2 };
  const SEV_TAG: Record<AlertRule['severity'], string> = { critical: 'is-danger', warning: 'is-warning', info: '' };

  const rows = $derived(
    db.siteAlerts
      .filter((a) => {
        if (stateFilter === 'active' && a.state !== 'firing' && a.state !== 'pending') return false;
        if (stateFilter === 'silenced' && a.state !== 'silenced') return false;
        const q = filter.trim().toLowerCase();
        return !q || a.name.toLowerCase().includes(q) || a.folder.toLowerCase().includes(q) || (a.value ?? '').toLowerCase().includes(q);
      })
      .slice()
      .sort((a, b) => ORDER[a.state] - ORDER[b.state] || SEV[a.severity] - SEV[b.severity])
  );

  const selected = $derived(db.siteAlerts.find((a) => a.id === param('rule')) ?? null);
  const count = (s: AlertRule['state']) => db.siteAlerts.filter((a) => a.state === s).length;

  const SILENCE = [
    { label: 'Silence for 1 hour', minutes: 60 },
    { label: 'Silence for 4 hours', minutes: 240 },
    { label: 'Silence for 1 day', minutes: 1440 }
  ];

  const columns: TableColumn<AlertRule>[] = [
    { key: 'state', label: 'State', width: 120, sortable: true, sortValue: (a) => ORDER[a.state], render: stateCell },
    { key: 'name', label: 'Rule', sortable: true, render: nameCell },
    { key: 'severity', label: 'Severity', width: 100, sortable: true, sortValue: (a) => SEV[a.severity], render: sevCell },
    { key: 'value', label: 'Value', mono: true, render: valueCell },
    { key: 'activeSince', label: 'Active for', num: true, width: 120, text: (a) => (a.activeSince ? since(a.activeSince, db.now()) : '–') }
  ];
</script>

{#snippet stateCell(a: AlertRule)}
  <Status tone={alertTone(a)} pulse={a.state === 'firing'}>{ALERT_WORD[a.state]}</Status>
{/snippet}

{#snippet nameCell(a: AlertRule)}
  <span class="al-name">
    <span class="u-name">{a.name}</span>
    <span class="al-folder">{a.folder}</span>
  </span>
{/snippet}

{#snippet sevCell(a: AlertRule)}
  <span class="u-cell-tag {SEV_TAG[a.severity]}">{a.severity}</span>
{/snippet}

{#snippet valueCell(a: AlertRule)}
  {a.value ?? '–'}
{/snippet}

<div class="u-main-col">
  <PageHeader
    loading={!db.ready}
    title="Alerts"
    meta={[
      { value: count('firing'), label: 'firing', tone: count('firing') ? 'danger' : undefined },
      { value: count('pending'), label: 'pending', tone: count('pending') ? 'warning' : undefined },
      { value: count('silenced'), label: 'silenced' },
      { value: db.siteAlerts.length, label: 'rules' }
    ]}
  />

  <div class="u-main-body">
    <div class="u-toolbar">
      <Input icon="search" placeholder="Rule, folder or value" hotkey="/" bind:value={filter} />
      <Segmented
        value={stateFilter}
        onchange={(v) => (stateFilter = v as typeof stateFilter)}
        items={[
          { value: 'active', label: 'Firing and pending' },
          { value: 'silenced', label: 'Silenced' },
          { value: 'all', label: 'All rules' }
        ]}
      />
    </div>

    {#if db.ready && rows.length === 0}
      <EmptyState
        title={stateFilter === 'active' ? `Nothing is firing or pending on ${db.siteId}.` : 'No rule matches this filter.'}
      >
        {#snippet action()}
          <Button size="sm" onclick={() => ((stateFilter = 'all'), (filter = ''))}>Show all rules</Button>
        {/snippet}
      </EmptyState>
    {:else}
      <Table
        loading={!db.ready}
        {columns}
        {rows}
        rowKey={(a) => a.id}
        selected={selected?.id ?? null}
        onrowclick={(a) => setParam('rule', selected?.id === a.id ? null : a.id)}
      />
    {/if}
  </div>
</div>

{#if selected}
  {@const a = selected}
  <Inspector title={a.name} subtitle="{a.folder} · {a.severity} · for {a.forDuration}" onclose={() => setParam('rule', null)}>
    {#snippet status()}
      <Status tone={alertTone(a)} pulse={a.state === 'firing'}>{ALERT_WORD[a.state]}</Status>
    {/snippet}
    {#snippet actions()}
      {#if a.silencedUntil}
        <Button size="sm" onclick={() => void api.silence(a.id, null)}>End silence</Button>
      {:else}
        <Dropdown items={SILENCE.map((s) => ({ label: s.label, onSelect: () => void api.silence(a.id, s.minutes) }))}>
          {#snippet trigger({ toggle })}
            <Button size="sm" iconRight="chevron-down" onclick={toggle}>Silence</Button>
          {/snippet}
        </Dropdown>
      {/if}
    {/snippet}

    <Section title="Now">
      <KeyValue
        items={[
          { label: 'Value', value: a.value ?? 'within threshold' },
          { label: 'Active for', value: a.activeSince ? since(a.activeSince, db.now()) : '–' },
          { label: 'Evaluated', value: ago(a.lastEval, db.now()) },
          ...(a.silencedUntil ? [{ label: 'Silenced until', value: when(a.silencedUntil, db.now()) }] : [])
        ]}
      />
      <p class="al-summary">{a.summary}.</p>
    </Section>

    <Section title="Query">
      <CodeBlock code={a.expr} />
      <KeyValue items={Object.entries(a.labels).map(([k, v]) => ({ label: k, value: v, mono: true }))} />
    </Section>

    {#if a.history.length}
      <Section title="State history">
        <Timeline
          dense
          items={a.history.map((h) => ({
            time: when(h.time, db.now()),
            title: `${ALERT_WORD[h.from]} to ${ALERT_WORD[h.to]}`,
            tone: ALERT_TONE[h.to]
          }))}
        />
      </Section>
    {/if}
  </Inspector>
{/if}

<style>
  .al-name {
    display: flex;
    flex-direction: column;
    gap: 1px;
    line-height: 18px;
  }
  .al-folder {
    font-size: 12px;
    line-height: 16px;
    color: var(--ink-muted);
  }
  .al-summary {
    margin: 0;
    font-size: 14px;
  }
</style>
