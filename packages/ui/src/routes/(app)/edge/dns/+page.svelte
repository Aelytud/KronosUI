<script lang="ts">
  import {
    Button,
    EmptyState,
    ErrorState,
    Input,
    LoadingBar,
    PageHeader,
    Segmented,
    Select,
    Switch,
    Table,
    pushToast,
    pushUndo,
    type TableColumn
  } from '$lib';
  import ZoneSelect from '../../../../demo/ZoneSelect.svelte';
  import { ApiFailure, act, db, query, request } from '../../../../demo/store.svelte.js';
  import { ago } from '../../../../demo/format.js';
  import type { DnsRecord, DnsType } from '../../../../demo/types.js';

  const q = query(
    () => db.zoneId,
    () => request<DnsRecord[]>('GET', `/api/zones/${db.zoneId}/dns`)
  );

  let filter = $state('');
  let typeFilter = $state<'all' | DnsType>('all');

  // The editor: null when closed, an empty draft to add, a copy to edit.
  type Draft = { id?: string; type: DnsType; name: string; content: string; proxied: boolean; ttl: string; priority: string; comment: string };
  let draft = $state<Draft | null>(null);
  let saving = $state(false);
  let draftError = $state<string | null>(null);

  const PROXYABLE: DnsType[] = ['A', 'AAAA', 'CNAME'];
  const CONTENT_LABEL: Record<DnsType, string> = {
    A: 'IPv4 address',
    AAAA: 'IPv6 address',
    CNAME: 'Target',
    TXT: 'Content',
    MX: 'Mail server',
    SRV: 'Target'
  };
  const TTLS = [
    { value: '1', label: 'Auto' },
    { value: '120', label: '2 min' },
    { value: '300', label: '5 min' },
    { value: '3600', label: '1 hour' },
    { value: '86400', label: '1 day' }
  ];
  const ttlText = (ttl: number) => TTLS.find((t) => t.value === String(ttl))?.label ?? `${ttl} s`;

  const rows = $derived(
    (q.data ?? []).filter((r) => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      const s = filter.trim().toLowerCase();
      return !s || r.name.toLowerCase().includes(s) || r.content.toLowerCase().includes(s) || (r.comment ?? '').toLowerCase().includes(s);
    })
  );

  const fqdn = (name: string) => (name === db.zoneId || name.endsWith('.' + db.zoneId) ? name : `${name}.${db.zoneId}`);

  function openNew(): void {
    draftError = null;
    draft = { type: 'A', name: '', content: '', proxied: true, ttl: '1', priority: '10', comment: '' };
  }

  function openEdit(r: DnsRecord): void {
    draftError = null;
    draft = {
      id: r.id,
      type: r.type,
      name: r.name,
      content: r.content,
      proxied: r.proxied,
      ttl: String(r.ttl),
      priority: String(r.priority ?? 10),
      comment: r.comment ?? ''
    };
  }

  async function save(): Promise<void> {
    if (!draft || saving) return;
    saving = true;
    draftError = null;
    const body = {
      type: draft.type,
      name: draft.name.trim(),
      content: draft.content.trim(),
      proxied: PROXYABLE.includes(draft.type) && draft.proxied,
      ttl: Number(draft.ttl),
      priority: draft.type === 'MX' || draft.type === 'SRV' ? Number(draft.priority) : undefined,
      comment: draft.comment.trim() || undefined
    };
    try {
      if (draft.id) await request('PATCH', `/api/zones/${db.zoneId}/dns/${draft.id}`, body);
      else await request('POST', `/api/zones/${db.zoneId}/dns`, body);
      pushToast({ title: draft.id ? `Updated ${body.type} ${body.name}` : `Added ${body.type} ${body.name}`, tone: 'success' });
      draft = null;
      await q.reload();
    } catch (err) {
      draftError = (err as ApiFailure).message;
    } finally {
      saving = false;
    }
  }

  async function toggleProxy(r: DnsRecord, on: boolean): Promise<void> {
    const ok = await act(request('PATCH', `/api/zones/${db.zoneId}/dns/${r.id}`, { proxied: on }));
    if (ok) await q.reload();
  }

  // Deleting is immediate and can be undone from the toast, instead of a confirm dialog
  // that people click through without reading.
  async function remove(r: DnsRecord): Promise<void> {
    const zone = db.zoneId;
    const ok = await act(request('DELETE', `/api/zones/${zone}/dns/${r.id}`));
    if (ok === null) return;
    await q.reload();
    pushUndo(`Deleted ${r.type} ${r.name}`, () => {
      const { type, name, content, proxied, ttl, priority, comment } = r;
      void act(request('POST', `/api/zones/${zone}/dns`, { type, name, content, proxied, ttl, priority, comment }), {
        success: `Restored ${type} ${name}`
      }).then((back) => {
        if (back !== null) void q.reload();
      });
    });
  }

  const columns: TableColumn<DnsRecord>[] = [
    { key: 'type', label: 'Type', mono: true, width: 72, sortable: true },
    { key: 'name', label: 'Name', sortable: true, render: nameCell },
    { key: 'content', label: 'Content', mono: true, truncate: true, render: contentCell },
    { key: 'proxied', label: 'Proxy status', width: 160, render: proxyCell },
    { key: 'ttl', label: 'TTL', width: 80, muted: true, text: (r) => (r.proxied ? 'Auto' : ttlText(r.ttl)) },
    { key: 'modifiedAt', label: 'Changed', num: true, sortable: true, text: (r) => ago(r.modifiedAt, db.now()) }
  ];
</script>

{#snippet nameCell(r: DnsRecord)}
  <span class="dns-name">
    <span class="u-name u-mono">{r.name}</span>
    {#if r.comment}<span class="dns-comment">{r.comment}</span>{/if}
  </span>
{/snippet}

{#snippet contentCell(r: DnsRecord)}
  <span class="u-cell-truncate" title={r.content}>{r.priority !== undefined && r.type === 'MX' ? `${r.priority} ` : ''}{r.content}</span>
{/snippet}

{#snippet proxyCell(r: DnsRecord)}
  {#if PROXYABLE.includes(r.type)}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <span onclick={(e) => e.stopPropagation()}>
      <Switch label={r.proxied ? 'Proxied' : 'DNS only'} checked={r.proxied} onchange={(v) => void toggleProxy(r, v)} />
    </span>
  {:else}
    <span class="u-muted">DNS only</span>
  {/if}
{/snippet}

<div class="u-main-col">
  <PageHeader
    loading={!q.data}
    title="DNS records"
    meta={q.data
      ? [
          { value: q.data.length, label: 'records' },
          { value: q.data.filter((r) => r.proxied).length, label: 'proxied' }
        ]
      : [
          { value: '00', label: 'records' },
          { value: '0', label: 'proxied' }
        ]}
  >
    {#snippet actions()}
      <ZoneSelect />
      <Button variant="primary" icon="plus" shortcut="c" onclick={openNew}>Add record</Button>
    {/snippet}
  </PageHeader>

  {#if q.refreshing}
    <LoadingBar label="Reloading records" />
  {/if}

  <div class="u-main-body">
    {#if draft}
      <form
        class="dns-editor"
        onsubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <h2 class="dns-editor-title">{draft.id ? `Edit ${draft.type} ${draft.name}` : 'Add record'}</h2>
        <div class="dns-editor-grid">
          <Select
            label="Type"
            value={draft.type}
            mono
            onchange={(v) => (draft!.type = v as DnsType)}
            options={(['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'SRV'] as const).map((t) => ({ value: t, label: t }))}
          />
          <Input label="Name" mono bind:value={draft.name} placeholder="www" hint="Use @ for {db.zoneId}" />
          <Input
            label={CONTENT_LABEL[draft.type]}
            mono
            bind:value={draft.content}
            placeholder={draft.type === 'A' ? '185.42.117.9' : draft.type === 'CNAME' ? 'tunnel-fra-01.edge.net' : ''}
          />
          {#if draft.type === 'MX' || draft.type === 'SRV'}
            <Input label="Priority" mono bind:value={draft.priority} />
          {/if}
          <Select
            label="TTL"
            value={draft.proxied && PROXYABLE.includes(draft.type) ? '1' : draft.ttl}
            disabled={draft.proxied && PROXYABLE.includes(draft.type)}
            onchange={(v) => (draft!.ttl = v)}
            options={TTLS}
          />
        </div>
        <div class="dns-editor-grid">
          <Switch
            label="Proxy through the edge"
            description={PROXYABLE.includes(draft.type)
              ? 'Hides the origin IP and caches; TTL is automatic'
              : `${draft.type} records are always DNS only`}
            checked={draft.proxied && PROXYABLE.includes(draft.type)}
            disabled={!PROXYABLE.includes(draft.type)}
            onchange={(v) => (draft!.proxied = v)}
          />
          <Input label="Comment" optional bind:value={draft.comment} />
        </div>
        {#if draftError}
          <p class="dns-error" role="alert">{draftError}</p>
        {/if}
        <div class="dns-editor-actions">
          <Button variant="ghost" onclick={() => (draft = null)}>Cancel</Button>
          <Button variant="primary" type="submit" shortcut="mod+enter" loading={saving}>{draft.id ? 'Save' : 'Add record'}</Button>
        </div>
      </form>
    {/if}

    <div class="u-toolbar">
      <Input icon="search" placeholder="Name, content or comment" hotkey="/" bind:value={filter} />
      <Segmented
        value={typeFilter}
        onchange={(v) => (typeFilter = v as typeof typeFilter)}
        items={[{ value: 'all', label: 'All' }, ...(['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'SRV'] as const).map((t) => ({ value: t, label: t }))]}
      />
    </div>

    {#if q.error && !q.data}
      <ErrorState title="Records did not load" description="The DNS API did not answer." code={String(q.error.status || '')} details={q.error.message} onretry={q.reload} />
    {:else if !q.loading && rows.length === 0}
      <EmptyState title={q.data?.length ? 'No record matches this filter.' : `${db.zoneId} has no records yet.`}>
        {#snippet action()}
          <Button size="sm" onclick={openNew}>Add record</Button>
        {/snippet}
      </EmptyState>
    {:else}
      <Table loading={!q.data} {columns} {rows} rowKey={(r) => r.id} defaultSort={{ key: 'type', dir: 'asc' }} onrowclick={openEdit} selected={draft?.id ?? null}>
        {#snippet rowActions(r)}
          <Button size="sm" variant="ghost" icon="trash" label="Delete {r.name}" onclick={() => void remove(r)} />
        {/snippet}
      </Table>
      {#if db.zone}
        <p class="dns-foot">{db.zone.name} is served by {db.zone.nameservers.join(' and ')}.</p>
      {/if}
    {/if}
  </div>
</div>

<style>
  .dns-name {
    display: flex;
    flex-direction: column;
    gap: 1px;
    line-height: 18px;
  }
  .dns-comment {
    font-family: var(--font-sans);
    font-size: 12px;
    line-height: 16px;
    color: var(--ink-muted);
  }
  .dns-editor {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: var(--space-4);
    background: var(--bg-200);
    border-radius: var(--radius-md);
  }
  .dns-editor-title {
    margin: 0;
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
  }
  .dns-editor-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: var(--space-4);
    align-items: start;
  }
  .dns-editor-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
  .dns-error {
    margin: 0;
    font-size: 14px;
    color: var(--danger);
  }
  .dns-foot {
    margin: 0;
    font-size: 13px;
    color: var(--ink-muted);
  }
</style>
