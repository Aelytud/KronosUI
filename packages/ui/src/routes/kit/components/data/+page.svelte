<script lang="ts">
  import { BarList, Button, EmptyState, FileBrowser, LogView, MetricList, SortList, Status, Switch, Table, Terminal, type LogLine, type TableColumn } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { LONG, menu, noop, wave } from '../../../../demo/gallery/data.js';

  let order = $state(['Weather', 'Agenda', LONG, 'Notes']);
  function move(from: number, to: number): void {
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    order = next;
  }

  interface Host { id: string; name: string; node: string; status: string; cpu: number; note: string }
  const hosts: Host[] = [
    { id: 'h1', name: 'gitlab', node: 'pve-01', status: 'running', cpu: 34, note: 'Code' },
    { id: 'h2', name: 'vaultwarden', node: 'pve-01', status: 'running', cpu: 3, note: LONG },
    { id: 'h3', name: 'minecraft-smp', node: 'pve-02', status: 'stopped', cpu: 0, note: '' },
    { id: 'h4', name: LONG, node: 'pve-03', status: 'failed', cpu: 100, note: 'Backups' }
  ];
  const columns: TableColumn<Host>[] = $derived([
    { key: 'name', label: 'Name', sortable: true, truncate: true },
    { key: 'node', label: 'Node', mono: true },
    { key: 'status', label: 'Status', render: state },
    { key: 'note', label: 'Note', muted: true, truncate: true, optional: true },
    { key: 'cpu', label: 'CPU %', num: true, sortable: true }
  ]);
  let selection = $state<(string | number)[]>(['h1']);
  const t0 = Date.UTC(2026, 11, 24, 14, 0, 0);
  const lines: LogLine[] = Array.from({ length: 80 }, (_, i) => ({ id: i, at: t0 + i * 4000, time: new Date(t0 + i * 4000).toISOString().slice(11, 19), level: i % 17 === 0 ? 'error' : i % 9 === 0 ? 'warn' : i % 5 === 0 ? 'debug' : 'info', source: i % 2 ? 'web' : 'worker', msg: i % 13 === 0 ? `${LONG} ${LONG}` : `GET /api/v1/machines 200 in ${i} ms` }));
  const entries = [
    { name: 'world', dir: true, modified: '2026-12-20T10:00:00Z' }, { name: 'server.properties', size: 1204, modified: '2026-12-22T10:00:00Z', mode: '-rw-r--r--' },
    { name: `${LONG}.zip`, size: 12_400_000, modified: '2026-12-01T10:00:00Z' }, { name: 'eula.txt', size: 12 }
  ];
</script>

{#snippet state(h: Host)}<Status tone={h.status === 'running' ? 'success' : h.status === 'failed' ? 'danger' : undefined}>{h.status}</Status>{/snippet}

{#snippet sortRow(o: string)}<div class="sort-row"><span>{o}</span><Switch label={o} hideLabel checked /></div>{/snippet}
<Spec name="SortList"><Case label="drag or arrow keys" w={360}><SortList label="Widgets" items={order} key={(o) => o} name={(o) => o} onmove={move} row={sortRow} /></Case></Spec>
<Spec name="Table">
  <Case label="sorted, selected row, actions" full><Table {columns} rows={hosts} selected="h2" defaultSort={{ key: 'cpu', dir: 'desc' }} onrowclick={noop}>{#snippet rowActions()}<Button size="sm" variant="ghost" icon="more" label="More" />{/snippet}</Table></Case>
  <Case label="with checkboxes" full><Table {columns} rows={hosts} selectable bind:selection>{#snippet bulkActions(sel)}<Button size="sm">Restart {sel.length}</Button><Button size="sm" variant="danger">Stop</Button>{/snippet}</Table></Case>
  <Case label="dense" full><Table dense {columns} rows={hosts} /></Case>
  <Case label="hover" full force="hover"><Table {columns} rows={hosts.slice(0, 2)} onrowclick={noop} /></Case>
  <Case label="loading" full><Table {columns} rows={[]} loading skeletonRows={3} /></Case>
  <Case label="empty" full><Table {columns} rows={[]} /></Case>
  <Case label="own empty text" full><Table {columns} rows={[]}>{#snippet empty()}<EmptyState title="No machines yet" />{/snippet}</Table></Case>
  <Case label="narrow" w={320}><Table {columns} rows={hosts} /></Case>
</Spec>
<Spec name="MetricList"><Case label="default" w={460}><MetricList label="Today" items={[{ label: 'Requests', value: '12.4', unit: 'k', trend: wave(24, 40, 20), delta: 12, goodWhen: 'up', period: 'yesterday' }, { label: 'Errors', description: '5xx answers', value: '3', delta: 40, goodWhen: 'down', status: { tone: 'danger' } }, { label: LONG, value: '1,204,332', unit: 'ms' }]} /></Case></Spec>
<Spec name="BarList"><Case label="default" w={360}><BarList items={[{ label: 'gitlab', value: 80, display: '80 %', main: true }, { label: LONG, value: 40 }, { label: 'nothing', value: 0 }]} /></Case><Case label="loading" w={360}><BarList items={[]} loading skeletonRows={3} /></Case><Case label="empty" w={360}><BarList items={[]} /></Case></Spec>
<Spec name="LogView"><Case label="default" full><LogView {lines} height={280} fileName="gitlab" /></Case><Case label="loading" w={460}><LogView lines={[]} loading height={160} /></Case><Case label="empty" w={460}><LogView lines={[]} height={160} /></Case><Case label="narrow" w={340}><LogView {lines} height={240} wrap /></Case></Spec>
<Spec name="Terminal"><Case label="default" full><Terminal toolbar height={220} lines={['\u001b[32mINFO\u001b[0m Server started', '\u001b[33mWARN\u001b[0m Low memory', LONG + LONG]} onsubmit={noop} fileName="console" /></Case><Case label="disabled" w={420}><Terminal height={160} lines={[]} disabled disabledText="The server is stopped." onsubmit={noop} /></Case></Spec>
<Spec name="FileBrowser"><Case label="default" full><FileBrowser path="/data/world" {entries} onnavigate={noop} onopen={noop} menu={() => menu} onupload={noop} selected={['eula.txt']}>{#snippet bulk(sel)}<Button size="sm" variant="danger">Delete {sel.length}</Button>{/snippet}</FileBrowser></Case><Case label="loading" w={460}><FileBrowser path="/" entries={[]} loading onnavigate={noop} /></Case><Case label="empty" w={460}><FileBrowser path="/data" entries={[]} onnavigate={noop} /></Case><Case label="narrow" w={320}><FileBrowser path="/data/a/very/long/path/that/goes/on" {entries} onnavigate={noop} menu={() => menu} /></Case></Spec>

<style>
  .sort-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); min-height: 44px; }
  .sort-row > span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
