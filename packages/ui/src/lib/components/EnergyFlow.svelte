<script lang="ts" module>
  export interface EnergyPart {
    id: string;
    name: string;
    /** Power right now; 0 keeps the entry visible without a stream. */
    watts: number;
    kind: 'solar' | 'battery' | 'grid' | 'use' | 'rest';
    /** Second line: "Charging", "Full in 2 h". */
    detail?: string;
    /** Charge of a battery, 0..100. */
    level?: number | null;
    href?: string;
  }

  const COLOR: Record<EnergyPart['kind'], string> = {
    solar: 'var(--energy-solar)',
    battery: 'var(--energy-battery)',
    grid: 'var(--energy-grid)',
    use: 'var(--ink-muted)',
    rest: 'var(--ink-subtle)'
  };

  export function formatWatts(w: number): string {
    return Math.abs(w) >= 1000 ? `${(w / 1000).toFixed(Math.abs(w) >= 10_000 ? 1 : 2)} kW` : `${Math.round(w)} W`;
  }
</script>

<script lang="ts">
  /**
   * Power of a home as a flow drawn to scale: every solar array, battery and the grid on the
   * left, everything that uses, stores or buys power on the right. Any number of each.
   */
  interface Props {
    sources: EnergyPart[];
    uses: EnergyPart[];
    label?: string;
    /** Height of the bar in the middle, which stands for all power flowing. */
    scale?: number;
    /** Height of the whole diagram; the bar shrinks until everything fits. Wins over `scale`. */
    fit?: number;
    class?: string;
  }
  let { sources, uses, label = 'Power flow', scale: wanted = 190, fit, class: className = '' }: Props = $props();

  const HUB = 8;
  const TOP = 26;
  let width = $state(0);
  let focus = $state<string | null>(null);
  const narrow = $derived(width < 560);
  const card = $derived(narrow ? Math.max(104, width * 0.35) : Math.min(230, width * 0.3));
  const GAP = $derived(narrow ? 6 : 8);
  const minH = $derived(narrow ? 58 : 46);

  const sum = (l: EnergyPart[]) => l.reduce((n, p) => n + p.watts, 0);
  /** Measured values never add up exactly; the larger side sets the scale. */
  const total = $derived(Math.max(sum(sources), sum(uses)));

  interface Placed { p: EnergyPart; y: number; h: number; t: number; hubY: number }
  const stackAt = (l: EnergyPart[], perWatt: number) => l.reduce((n, p) => n + Math.max(minH, p.watts * perWatt), 0) + GAP * Math.max(0, l.length - 1);
  const scale = $derived.by(() => {
    if (fit === undefined || total <= 0) return wanted;
    const room = fit - TOP;
    let s = room;
    while (s > 40 && Math.max(stackAt(sources, s / total), stackAt(uses, s / total)) > room) s -= 4;
    return s;
  });
  const perWatt = $derived(total > 0 ? scale / total : 0);
  const stackH = (l: EnergyPart[]) => stackAt(l, perWatt);
  const height = $derived(!sources.length && !uses.length ? 96 : Math.max(stackH(sources), stackH(uses), total > 0 ? scale : 0) + TOP);
  const hubTop = $derived(TOP + (height - TOP - scale) / 2);

  function place(list: EnergyPart[]): Placed[] {
    let y = TOP + (height - TOP - stackH(list)) / 2;
    let hubY = hubTop + (scale - sum(list) * perWatt) / 2;
    return list.map((p) => {
      const t = p.watts * perWatt;
      const h = Math.max(minH, t);
      const at = { p, y, h, t, hubY };
      y += h + GAP;
      hubY += t;
      return at;
    });
  }
  const left = $derived(place(sources));
  const right = $derived(place(uses));
  const hubX = $derived(width / 2 - HUB / 2);

  /** A ribbon of constant thickness between a card and the bar. */
  function ribbon(x1: number, y1: number, x2: number, y2: number, t: number): string {
    const m = (x1 + x2) / 2;
    const h = Math.max(t, 1.5);
    return `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2} L${x2},${y2 + h} C${m},${y2 + h} ${m},${y1 + h} ${x1},${y1 + h} Z`;
  }
  const middle = (x1: number, y1: number, x2: number, y2: number, t: number) => {
    const m = (x1 + x2) / 2;
    return `M${x1},${y1 + t / 2} C${m},${y1 + t / 2} ${m},${y2 + t / 2} ${x2},${y2 + t / 2}`;
  };
  /** More power moves faster, on a log scale so a small load still moves. */
  const seconds = (w: number) => (2.6 - Math.min(1.8, Math.log10(1 + w) * 0.45)).toFixed(2);
  const spoken = $derived(
    `${label}. From ${sources.map((p) => `${p.name} ${formatWatts(p.watts)}`).join(', ') || 'nothing'}. To ${uses.map((p) => `${p.name} ${formatWatts(p.watts)}`).join(', ') || 'nothing'}.`
  );
</script>

{#snippet item(a: Placed, side: 'source' | 'use')}
  <li
    class={['u-ef-item', `is-${side}`, a.p.watts > 0 ? '' : 'is-idle'].filter(Boolean).join(' ')}
    style:--c={COLOR[a.p.kind]}
    style:top="{a.y}px"
    style:height="{a.h}px"
    style:width="{card}px"
    style:left={side === 'source' ? '0' : undefined}
    style:right={side === 'use' ? '0' : undefined}
    onpointerenter={() => (focus = a.p.id)}
    onpointerleave={() => (focus = null)}
  >
    <span class="u-ef-head">
      {#if a.p.href}<a class="u-ef-name" href={a.p.href} title={a.p.name}>{a.p.name}</a>{:else}<span class="u-ef-name" title={a.p.name}>{a.p.name}</span>{/if}
      <span class="u-ef-w">{formatWatts(a.p.watts)}</span>
    </span>
    {#if a.p.detail || typeof a.p.level === 'number'}
      <span class="u-ef-sub">
        {#if typeof a.p.level === 'number'}
          <span class="u-ef-level" class:is-low={a.p.level < 20} aria-hidden="true"><i style:width="{Math.max(0, Math.min(100, a.p.level))}%"></i></span>
        {/if}
        <span>{[typeof a.p.level === 'number' ? `${Math.round(a.p.level)} %` : '', narrow && typeof a.p.level === 'number' ? '' : a.p.detail].filter(Boolean).join(', ')}</span>
      </span>
    {/if}
  </li>
{/snippet}

{#snippet stream(a: Placed, x1: number, y1: number, x2: number, y2: number)}
  {@const on = focus === a.p.id ? 'is-focus' : ''}
  <path class={['u-ef-ribbon', a.p.watts > 0 ? '' : 'is-idle', on].filter(Boolean).join(' ')} style:--c={COLOR[a.p.kind]} d={ribbon(x1, y1, x2, y2, a.t)} />
  {#if a.p.watts > 0}
    <path class={['u-ef-stream', on].filter(Boolean).join(' ')} style:--c={COLOR[a.p.kind]} style:--t="{seconds(a.p.watts)}s" d={middle(x1, y1, x2, y2, a.t)} />
  {/if}
{/snippet}

<div
  class={['u-ef', narrow ? 'is-narrow' : '', focus ? 'has-focus' : '', className].filter(Boolean).join(' ')}
  style:height="{height}px"
  bind:clientWidth={width}
>
  {#if !left.length && !right.length}
    <p class="u-ef-none">No power measured yet</p>
  {:else if width > 0}
    <svg class="u-ef-svg" {width} {height} role="img" aria-label={spoken}>
      {#each left as a (a.p.id)}
        {@render stream(a, card, a.y + (a.h - a.t) / 2, hubX, a.hubY)}
      {/each}
      {#each right as a (a.p.id)}
        {@render stream(a, hubX + HUB, a.hubY, width - card, a.y + (a.h - a.t) / 2)}
      {/each}
      <rect class="u-ef-hub" x={hubX} y={hubTop} width={HUB} height={scale} rx="2" />
    </svg>
    <span class="u-ef-total" style:left="{width / 2}px" style:top="{hubTop}px">{formatWatts(total)}</span>
    <ul class="u-ef-list" aria-label="Sources">{#each left as a (a.p.id)}{@render item(a, 'source')}{/each}</ul>
    <ul class="u-ef-list" aria-label="Uses">{#each right as a (a.p.id)}{@render item(a, 'use')}{/each}</ul>
  {/if}
</div>
