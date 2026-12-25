<script lang="ts" module>
  import type { Tone } from '../platform/types.js';

  export interface TopoDetail {
    label: string;
    value: string;
    tone?: Tone;
    mono?: boolean;
    /** 0..100: draws a small bar under the leader, coloured by load. */
    meter?: number;
  }

  /** Height of a collapsed node, and of each part of an expanded one; layouts size from these. */
  export const TOPO_NODE = { w: 184, h: 48, head: 30, row: 22, pad: 10 } as const;

  /** Height of a node with `rows` detail rows when expanded. */
  export function topoNodeHeight(rows: number, expanded: boolean): number {
    if (!expanded || rows === 0) return TOPO_NODE.h;
    return TOPO_NODE.h + TOPO_NODE.head + rows * TOPO_NODE.row + TOPO_NODE.pad;
  }
</script>

<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { RailIconName, TopoNodeKind } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import { getTopologyContext } from './Topology.svelte';


  /**
   * A node on the Topology map, built like a component card: a ringed shell around an inner
   * card with icon, name, address and a count, and a chevron that opens a details section in
   * place (label, dotted leader, value). Clicking the card selects it; the chevron only folds.
   */
  interface Props {
    x: number;
    y: number;
    id?: string;
    name: string;
    kind?: TopoNodeKind;
    /** Icon instead of the one of the kind. */
    icon?: RailIconName;
    kindLabel?: string;
    addr?: string;
    /** Second line in words (a room, a protocol) instead of an address. */
    sub?: string;
    /** State in its tone colour, shown in the header and in the details. */
    status?: { tone?: Tone; label: string };
    /** Count next to the name (guests, clients, ports in use). */
    count?: number;
    /** Rows shown when expanded. */
    details?: TopoDetail[];
    expanded?: boolean;
    ontoggle?: () => void;
    selected?: boolean;
    dim?: boolean;
    onclick?: () => void;
  }

  let {
    x,
    y,
    id,
    name,
    kind = 'server',
    icon,
    kindLabel,
    addr,
    sub,
    status,
    count,
    details = [],
    expanded = false,
    ontoggle,
    selected = false,
    dim = false,
    onclick
  }: Props = $props();

  const KIND_ICON: Record<TopoNodeKind, RailIconName> = {
    cloud: 'cloud',
    firewall: 'shield',
    switch: 'switch',
    server: 'server',
    nas: 'database',
    cluster: 'layers',
    ap: 'wifi',
    clients: 'monitor',
    gpu: 'cpu'
  };

  const topo = getTopologyContext();
  const key = $derived(id ?? name);
  const h = $derived(topoNodeHeight(details.length, expanded));
  $effect(() => topo?.register(key, { x, y, w: TOPO_NODE.w, h, tone: status?.tone }));
  // An opened card shows all of its rows, also at the edge of the map.
  let wasExpanded = untrack(() => expanded);
  $effect(() => {
    if (expanded && !wasExpanded) void tick().then(() => topo?.reveal(key));
    wasExpanded = expanded;
  });
  const mark = $derived(topo?.mark(key) ?? '');
  const col = $derived(topo?.column(x) ?? 0);
  const alert = $derived(status?.tone === 'warning' || status?.tone === 'danger');
  const canExpand = $derived(details.length > 0 && Boolean(ontoggle));
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div
  class={[
    'u-node',
    selected ? 'is-selected' : '',
    status?.tone ? `is-${status.tone}` : '',
    expanded ? 'is-expanded' : '',
    dim || mark === 'dim' ? 'is-dim' : '',
    mark === 'lit' ? 'is-lit' : ''
  ]
    .filter(Boolean)
    .join(' ')}
  style:left="{x}px"
  style:top="{y}px"
  style:height="{h}px"
  style:--col={col}
  onpointerenter={(e) => e.pointerType === 'mouse' && topo?.hover(key)}
  onpointerleave={() => topo?.hover(null)}
>
  <div class="u-node-inner">
    <div class="u-node-head">
      <button type="button" class="u-node-main" {onclick} onfocus={(e) => e.currentTarget.matches(':focus-visible') && topo?.hover(key)} onblur={() => topo?.hover(null)} aria-pressed={selected}>
        <span class="u-node-icon"><Icon name={icon ?? KIND_ICON[kind]} /></span>
        <span class="u-node-text">
          <span class="u-node-name">
            <span class="u-node-name-text">{name}</span>
            {#if count !== undefined && count > 1}<span class="u-node-count">{count}</span>{/if}
          </span>
          {#if alert && status}
            <span class="u-node-addr is-tone">{status.label}</span>
          {:else if sub}
            <span class="u-node-addr is-text">{sub}</span>
          {:else if addr}
            <span class="u-node-addr">{addr}</span>
          {/if}
        </span>
      </button>
      {#if canExpand}
        <button type="button" class="u-node-chev" aria-expanded={expanded} aria-label={expanded ? `Collapse ${name}` : `Expand ${name}`} onclick={ontoggle}>
          <Icon name="chevron-down" />
        </button>
      {/if}
    </div>

    {#if expanded && details.length}
      <div class="u-node-details">
        <div class="u-node-section">{kindLabel ?? kind}</div>
        {#each details as d, i (d.label)}
          <div class="u-node-row" style:--i={i}>
            <span class="u-node-row-label">{d.label}</span>
            <span class="u-node-leader" aria-hidden="true">
              {#if d.meter !== undefined}
                <i class={d.meter >= 85 ? 'is-danger' : d.meter >= 65 ? 'is-warning' : ''} style:width="{Math.max(2, Math.min(100, d.meter))}%"></i>
              {/if}
            </span>
            <span class={['u-node-row-value', d.mono ? 'is-mono' : '', d.tone ? `is-${d.tone}` : ''].filter(Boolean).join(' ')}>{d.value}</span>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>
