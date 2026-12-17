<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    Button,
    Input,
    Inspector,
    KeyValue,
    PageHeader,
    Section,
    Status,
    Topology,
    TopologyNode,
    TOPO_NODE,
    layoutTree,
    topoNodeHeight,
    type TopoDetail,
    type TopoLink,
    type TopoZone,
    type TopoNodeKind,
    type Tone
  } from '$lib';
  import { db } from '../../../../demo/store.svelte.js';
  import { rate, since } from '../../../../demo/format.js';
  import { DEVICE_TONE, DEVICE_WORD, HOST_TONE } from '../../../../demo/tones.js';
  import { param, setParam } from '../../../../demo/url.js';

  interface Node {
    id: string;
    parent: string | null;
    name: string;
    kind: TopoNodeKind;
    kindLabel: string;
    addr?: string;
    tone?: Tone;
    state: string;
    idle?: boolean;
    speed?: TopoLink['speed'];
    rate?: number;
    meters?: { label: string; value: number }[];
    facts?: string;
    href?: string;
  }

  // Everything hangs off the gateway: devices by their uplink, Proxmox
  // nodes and their guests by the switch they are patched into, and the
  // clients of each access point or switch as one summary node.
  const nodes = $derived.by<Node[]>(() => {
    const out: Node[] = [];
    const site = db.site;
    for (const d of db.siteDevices) {
      const up = d.uplink?.split(':')[0] ?? null;
      const port = d.uplink && up ? db.devices.find((x) => x.id === up)?.ports.find((p) => p.peer === d.id) : undefined;
      out.push({
        id: d.id,
        parent: up,
        name: d.name,
        kind: d.kind === 'gateway' ? 'firewall' : d.kind === 'switch' ? 'switch' : 'ap',
        kindLabel: d.model,
        addr: d.ip,
        tone: DEVICE_TONE[d.state] === 'success' ? undefined : DEVICE_TONE[d.state],
        state: DEVICE_WORD[d.state],
        idle: d.state !== 'online',
        speed: (port?.speed ?? 10000) >= 10000 ? '10g' : '1g',
        rate: d.rxMbps + d.txMbps,
        meters: d.state === 'online' ? [{ label: 'CPU', value: d.cpu }, { label: 'RAM', value: d.mem }] : [],
        href: `/network?device=${d.id}`
      });
    }
    // Proxmox nodes are wired clients of the aggregation switch.
    const pveParents = new Map<string, string>();
    for (const d of db.siteDevices) for (const p of d.ports) if (p.peer && /^(pve|lab)-\d+$/.test(p.peer)) pveParents.set(p.peer, d.id);
    for (const [node, parent] of pveParents) {
      const guests = db.siteHosts.filter((h) => h.node === node);
      out.push({
        id: node,
        parent,
        name: node,
        kind: 'server',
        kindLabel: 'Proxmox node',
        state: 'Online',
        speed: '10g',
        facts: `${guests.filter((g) => g.state === 'Running').length} of ${guests.length} guests running`
      });
      for (const h of guests) {
        out.push({
          id: `host-${h.id}`,
          parent: node,
          name: h.name,
          kind: h.role,
          kindLabel: `${h.kind} ${h.id}`,
          addr: h.ip,
          tone: HOST_TONE[h.state] === 'success' ? undefined : HOST_TONE[h.state],
          state: h.state,
          idle: h.state === 'Stopped',
          speed: 'virtual',
          meters: h.state === 'Stopped' ? [] : [{ label: 'CPU', value: h.cpu }, { label: 'RAM', value: Math.round((h.memUsed / h.memMax) * 100) }],
          facts: h.facts,
          href: `/compute?host=${h.id}`
        });
      }
    }
    for (const d of db.siteDevices) {
      if (d.kind === 'gateway') continue;
      const cs = db.siteClients.filter((c) => c.via === d.id && (d.kind === 'ap' || c.type !== 'server'));
      if (!cs.length) continue;
      out.push({
        id: `clients-${d.id}`,
        parent: d.id,
        name: `${cs.length} clients`,
        kind: 'clients',
        kindLabel: d.kind === 'ap' ? 'Wireless' : 'Wired',
        addr: rate(cs.reduce((a, c) => a + c.rxMbps + c.txMbps, 0)),
        state: 'Connected',
        speed: d.kind === 'ap' ? 'virtual' : '1g',
        rate: cs.reduce((a, c) => a + c.rxMbps + c.txMbps, 0),
        facts: cs.slice(0, 4).map((c) => c.name).join(', ') + (cs.length > 4 ? ` and ${cs.length - 4} more` : ''),
        href: `/network/clients`
      });
    }
    return out;
  });

  // Everything that feeds the gateway, stacked on the left and merging into it:
  // both WAN links, the tunnel to the other site and the Cloudflare tunnel for the zone.
  const upstreams = $derived.by<Node[]>(() => {
    const site = db.site;
    const other = db.sites.find((x) => x.id !== db.siteId);
    const wanNow = db.wanLive.at(-1);
    return [
      {
        id: 'wan1',
        parent: null,
        name: site?.wan.isp ?? 'Internet',
        kind: 'cloud',
        kindLabel: 'WAN 1 · fiber',
        addr: site?.wan.ip,
        state: 'Up',
        speed: '10g',
        rate: wanNow ? wanNow.rx + wanNow.tx : undefined
      },
      { id: 'wan2', parent: null, name: 'LTE backup', kind: 'ap', kindLabel: 'WAN 2 · failover', addr: '100.64.12.7', state: 'Standby', idle: true, speed: '1g' },
      {
        id: 'vpn',
        parent: null,
        name: `wg-${other?.id ?? 'peer'}`,
        kind: 'firewall',
        kindLabel: 'WireGuard tunnel',
        addr: '10.99.0.1/30',
        state: 'Up',
        speed: 'virtual',
        rate: 12
      },
      { id: 'cft', parent: null, name: 'cf-tunnel', kind: 'cloud', kindLabel: 'Cloudflare Tunnel', addr: db.zoneId, state: 'Healthy', speed: 'virtual', rate: 4.2 }
    ];
  });
  // Upstreams only make sense once there is a gateway to feed.
  const allNodes = $derived(nodes.some((n) => n.parent === null) ? [...upstreams, ...nodes] : nodes);
  const byId = $derived(new Map(allNodes.map((n) => [n.id, n])));
  const childCount = $derived.by(() => {
    const m = new Map<string, number>();
    for (const n of nodes) if (n.parent) m.set(n.parent, (m.get(n.parent) ?? 0) + 1);
    return m;
  });

  // What a card shows when opened: state, address, load and traffic, as leader rows.
  function detailsOf(n: Node): TopoDetail[] {
    const rows: TopoDetail[] = [{ label: 'State', value: n.state, tone: n.tone ?? (n.idle ? undefined : 'success') }];
    if (n.addr && n.kind !== 'clients') rows.push({ label: 'Address', value: n.addr, mono: true });
    for (const m of n.meters ?? []) rows.push({ label: m.label, value: `${m.value} %`, meter: m.value });
    if (n.rate !== undefined) rows.push({ label: 'Traffic', value: rate(n.rate) });
    const down = childCount.get(n.id);
    if (down) rows.push({ label: 'Downstream', value: String(down) });
    return rows;
  }

  // Opened cards, by id. Opening one makes room: the layout grows and the rest glides.
  let expanded = $state<string[]>([]);
  const toggle = (id: string) => (expanded = expanded.includes(id) ? expanded.filter((x) => x !== id) : [...expanded, id]);
  const allOpen = $derived(expanded.length >= allNodes.length);

  const heights = $derived(Object.fromEntries(allNodes.map((n) => [n.id, topoNodeHeight(detailsOf(n).length, expanded.includes(n.id))])));
  const COL_GAP = 52;
  const tree = $derived(
    layoutTree(nodes, { nodeW: TOPO_NODE.w, nodeH: TOPO_NODE.h, heights, colGap: COL_GAP, rowGap: 12, packCols: 3, packFrom: 3, packGap: 16 })
  );
  // The tree moves one column right; the upstreams stack in column 0, centred on the gateway.
  const layout = $derived.by(() => {
    const dx = TOPO_NODE.w + COL_GAP;
    const pad = 24;
    const pos: Record<string, { x: number; y: number; h: number }> = {};
    for (const [id, p] of Object.entries(tree.pos)) pos[id] = { ...p, x: p.x + dx };
    const links = tree.links.map((l) => ({ ...l, points: l.points.map(([x, y]) => [x + dx, y] as [number, number]) }));
    const groups = tree.groups.map((g) => ({ ...g, x: g.x + dx }));
    const root = nodes.find((n) => n.parent === null);
    const rp = root ? pos[root.id] : undefined;
    if (rp) {
      const anchorY = rp.y + Math.min(rp.h, TOPO_NODE.h) / 2;
      const hs = upstreams.map((u) => heights[u.id] ?? TOPO_NODE.h);
      const gap = 12;
      const total = hs.reduce((a, b) => a + b, 0) + gap * (hs.length - 1);
      let y = anchorY - total / 2;
      // Make room above when the stack would start above the top padding.
      const lift = y < pad ? pad - y : 0;
      if (lift) {
        for (const p of Object.values(pos)) p.y += lift;
        for (const l of links) for (const pt of l.points) pt[1] += lift;
        for (const g of groups) g.y += lift;
        y += lift;
      }
      const gwY = anchorY + lift;
      const busX = pad + TOPO_NODE.w + COL_GAP / 2;
      for (const [i, u] of upstreams.entries()) {
        pos[u.id] = { x: pad, y, h: hs[i]! };
        const uy = y + TOPO_NODE.h / 2;
        links.push({ from: u.id, to: root!.id, points: [[pad + TOPO_NODE.w, uy], [busX, uy], [busX, gwY], [rp.x, gwY]] });
        y += hs[i]! + gap;
      }
      return { pos, links, groups, width: tree.width + dx, height: Math.max(tree.height + lift, y + pad) };
    }
    return { pos, links, groups, width: tree.width + dx, height: tree.height };
  });

  const links = $derived<TopoLink[]>(
    layout.links.map((l) => {
      const a = byId.get(l.from);
      if (l.to.startsWith('grp:')) {
        // The link into a group frame stands for all its members.
        const members = nodes.filter((n) => n.parent === l.from);
        const total = members.reduce((s, n) => s + (n.rate ?? 0), 0);
        const bad = members.some((n) => n.tone === 'danger' || n.tone === 'warning');
        return { ...l, speed: members[0]?.speed ?? 'virtual', state: bad ? 'degraded' : 'active', rate: total ? rate(total) : undefined, flow: 0.5 };
      }
      // Into the gateway from an upstream: the upstream's state and traffic describe the link.
      const b = a && a.parent === null && upstreams.some((u) => u.id === a.id) ? a : byId.get(l.to)!;
      const bad = b.tone === 'danger' || b.tone === 'warning' || (b !== a && a?.tone === 'danger');
      return {
        ...l,
        speed: b.speed,
        state: b.idle ? 'idle' : bad ? 'degraded' : 'active',
        rate: b.rate !== undefined ? rate(b.rate) : undefined,
        // Packet speed follows traffic, on a log scale so a quiet link still moves.
        flow: b.rate !== undefined ? Math.min(1, Math.log10(1 + b.rate) / 3) : 0.35
      };
    })
  );

  const zones = $derived<TopoZone[]>(
    layout.groups.map((g) => {
      const members = nodes.filter((n) => n.parent === g.parent);
      const word = members.every((n) => n.id.startsWith('host-')) ? 'guests' : members.every((n) => n.kind === 'clients') ? 'client groups' : 'devices';
      const bad = members.filter((n) => n.tone === 'danger' || n.tone === 'warning').length;
      return { id: g.id, x: g.x, y: g.y, w: g.w, h: g.h, label: `${byId.get(g.parent)?.name ?? g.parent} · ${g.count} ${word}${bad ? ` · ${bad} need attention` : ''}` };
    })
  );

  const selected = $derived(byId.get(param('node') ?? '') ?? null);

  // Find a device by name or address and fly to it.
  let map = $state<ReturnType<typeof Topology> | null>(null);
  let find = $state('');
  const matches = $derived.by(() => {
    const q = find.trim().toLowerCase();
    if (!q) return [];
    return allNodes.filter((n) => n.name.toLowerCase().includes(q) || n.addr?.toLowerCase().includes(q) || n.kindLabel.toLowerCase().includes(q));
  });
  let hit = $state(0);
  $effect(() => {
    void find;
    hit = 0;
  });
  function jump(dir = 0): void {
    if (!matches.length) return;
    hit = (hit + dir + matches.length) % matches.length;
    const n = matches[hit]!;
    setParam('node', n.id);
  }
  // Selecting a node (click, search, a link from elsewhere) brings it into view.
  $effect(() => {
    const id = selected?.id;
    if (id && map) requestAnimationFrame(() => map?.focusNode(id));
  });
</script>

<div class="u-main-col topo-page">
  <PageHeader title="Topology">
    {#snippet actions()}
      {#if find.trim()}
        <span class="topo-hits">{matches.length ? `${hit + 1} of ${matches.length}` : 'No match'}</span>
      {/if}
      <div class="topo-find">
        <Input
          bind:value={find}
          icon="search"
          hotkey="/"
          placeholder="Find a device, guest or address"
          aria-label="Find in topology"
          onkeydown={(e: KeyboardEvent) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              jump(e.shiftKey ? -1 : matches.length && selected?.id === matches[hit]?.id ? 1 : 0);
            } else if (e.key === 'Escape') {
              find = '';
            }
          }}
        />
      </div>
    {/snippet}
  </PageHeader>
  <div class="topo-stage">
    <Topology
      bind:this={map}
      width={layout.width}
      height={layout.height}
      {links}
      {zones}
      fitKey="{db.siteId}:{allNodes.length}"
      activeNodeId={selected?.id ?? null}
      legend={[
        { label: '10 GbE', speed: '10g', state: 'active' },
        { label: '1 GbE', speed: '1g', state: 'active' },
        { label: 'Virtual or wireless', speed: 'virtual', state: 'active' },
        { label: 'Degraded', speed: '1g', state: 'degraded' }
      ]}
    >
      {#snippet extraControls()}
        <Button size="sm" variant="ghost" onclick={() => (expanded = allOpen ? [] : allNodes.map((n) => n.id))}>{allOpen ? 'Collapse all' : 'Expand all'}</Button>
      {/snippet}
      {#each allNodes as n (n.id)}
        {@const p = layout.pos[n.id]!}
        <TopologyNode
          x={p.x}
          y={p.y}
          id={n.id}
          name={n.name}
          kind={n.kind}
          kindLabel={n.kindLabel}
          addr={n.addr}
          status={{ tone: n.tone, label: n.state }}
          count={childCount.get(n.id)}
          details={detailsOf(n)}
          expanded={expanded.includes(n.id)}
          ontoggle={() => toggle(n.id)}
          selected={selected?.id === n.id}
          dim={find.trim() !== '' && !matches.some((m) => m.id === n.id)}
          onclick={() => setParam('node', selected?.id === n.id ? null : n.id)}
        />
      {/each}
    </Topology>
  </div>
</div>

{#if selected}
  <Inspector title={selected.name} subtitle={selected.kindLabel} onclose={() => setParam('node', null)}>
    {#snippet status()}
      <Status tone={selected.tone ?? (selected.idle ? undefined : 'success')}>{selected.state}</Status>
    {/snippet}
    {#snippet actions()}
      {#if selected.href}
        <Button size="sm" iconRight="chevron" onclick={() => void goto(selected.href!)}>Open details</Button>
      {/if}
    {/snippet}
    <Section title="Link">
      <KeyValue
        items={[
          ...(selected.addr ? [{ label: 'Address', value: selected.addr, mono: true }] : []),
          { label: 'Upstream', value: selected.parent ?? '–', mono: true },
          ...(selected.rate !== undefined ? [{ label: 'Throughput', value: rate(selected.rate) }] : []),
          { label: 'Downstream', value: String(nodes.filter((n) => n.parent === selected.id).length) }
        ]}
      />
    </Section>
    {#if selected.facts}
      <Section title="Notes">
        <p class="topo-facts">{selected.facts}</p>
      </Section>
    {/if}
    {#if selected.id.startsWith('host-')}
      {@const h = db.hosts.find((x) => `host-${x.id}` === selected.id)}
      {#if h}
        <Section title="Guest">
          <KeyValue
            items={[
              { label: 'Node', value: h.node, mono: true },
              { label: 'Uptime', value: since(h.bootedAt, db.now()) },
              { label: 'CPU', value: `${h.cpu} %` },
              { label: 'Memory', value: `${h.memUsed} / ${h.memMax} GB` }
            ]}
          />
        </Section>
      {/if}
    {/if}
  </Inspector>
{/if}

<style>
  .topo-page {
    height: 100%;
    overflow: hidden;
  }
  .topo-stage {
    flex: 1;
    min-height: 0;
    padding: var(--space-1) var(--space-6) var(--space-5);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .topo-find {
    width: 300px;
  }
  .topo-hits {
    font-size: 12px;
    color: var(--ink-subtle);
    font-variant-numeric: tabular-nums;
  }
  .topo-facts {
    margin: 0;
    font-size: 14px;
  }
</style>
