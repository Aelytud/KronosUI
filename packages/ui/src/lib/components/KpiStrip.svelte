<script lang="ts">
  import type { KpiItem } from '../platform/types.js';
  import Icon from './Icon.svelte';

  /**
   * Cloudflare stat cells: label, big value with a coloured delta, and a
   * full-bleed sparkline along the bottom. Cells are split by hairlines.
   * `trend: []` (or all zeros) shows the "No data" pill on a quiet wave.
   */
  interface Props {
    items: KpiItem[];
    /** Draw sparklines under the values (when items carry `trend`). */
    sparklines?: boolean;
    /** Keep labels, put placeholders where values, deltas and trends go. */
    loading?: boolean;
  }

  let { items, sparklines = true, loading = false }: Props = $props();
  const uid = $props.id();

  const W = 300;
  const H = 44;

  /** Average into at most `n` buckets so a 288-point day reads as a shape, not noise. */
  function downsample(data: number[], n = 56): number[] {
    if (data.length <= n) return data;
    const out: number[] = [];
    const step = data.length / n;
    for (let b = 0; b < n; b++) {
      const from = Math.floor(b * step);
      const to = Math.max(from + 1, Math.floor((b + 1) * step));
      let sum = 0;
      for (let i = from; i < to; i++) sum += data[i]!;
      out.push(sum / (to - from));
    }
    return out;
  }

  /** Smooth path through the points (Catmull-Rom as cubic Béziers, clamped to the box). */
  function path(raw: number[], min?: number): { line: string; area: string; end: [number, number] } {
    const data = downsample(raw);
    const lo = min ?? Math.min(...data);
    const hi = Math.max(...data, lo + 1e-9);
    const pts = data.map((v, i): [number, number] => [
      data.length === 1 ? W / 2 : (i / (data.length - 1)) * W,
      H - 6 - ((v - lo) / (hi - lo || 1)) * (H - 14)
    ]);
    const f = (n: number) => n.toFixed(1);
    let line = `M${f(pts[0]![0])},${f(pts[0]![1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? pts[i]!;
      const p1 = pts[i]!;
      const p2 = pts[i + 1]!;
      const p3 = pts[i + 2] ?? p2;
      const c1y = Math.min(H, Math.max(0, p1[1] + (p2[1] - p0[1]) / 6));
      const c2y = Math.min(H, Math.max(0, p2[1] - (p3[1] - p1[1]) / 6));
      line += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(c1y)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(c2y)} ${f(p2[0])},${f(p2[1])}`;
    }
    return { line, area: `${line} L${W},${H} L0,${H} Z`, end: pts.at(-1)! };
  }

  // A calm, fixed wave for empty cells, as in Cloudflare's "No data" state.
  const EMPTY = 'M0,30 C20,26 30,34 50,31 S80,24 100,30 S130,36 150,28 S175,20 200,29 S240,35 260,27 S285,24 300,30';

  const hasTrends = $derived(sparklines && (loading || items.some((i) => i.trend !== undefined)));
  // Ghost trends while loading: three calm, different waves.
  const GHOST = [
    'M0,32 C30,30 50,34 80,30 S130,22 160,26 S210,34 240,24 S280,18 300,22',
    'M0,26 C25,30 55,22 85,27 S135,33 165,25 S215,20 245,28 S285,30 300,24',
    'M0,30 C35,28 60,24 90,29 S140,31 170,23 S220,27 250,31 S285,22 300,26'
  ];
</script>

<div class={['u-kpis', hasTrends ? 'has-trends' : ''].filter(Boolean).join(' ')} style:--kpi-count={items.length}>
  {#each items as item, i (item.label)}
    {@const good =
      item.delta === undefined
        ? null
        : item.goodWhen === 'down'
          ? item.delta <= 0
          : item.delta >= 0}
    {@const empty = item.trend !== undefined && (item.trend.length === 0 || item.trend.every((v) => v === 0))}
    {@const tone = item.trendTone ? `var(--${item.trendTone})` : 'var(--data-1)'}
    <svelte:element this={item.href ? 'a' : 'div'} href={item.href} class={['u-kpi', item.href ? 'is-link' : ''].filter(Boolean).join(' ')} style:--i={i}>
      <span class="u-kpi-label">{item.label}</span>
      {#if loading}
        <span class="u-kpi-row"><span class="u-skel u-kpi-skel-value" style:--d="{i * 60}ms"></span><span class="u-skel u-kpi-skel-delta" style:--d="{i * 60 + 40}ms"></span></span>
        {#if hasTrends}
          <span class="u-kpi-spark" aria-hidden="true">
            <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none">
              <path class="u-cskel-line" d={GHOST[i % GHOST.length]} />
            </svg>
          </span>
        {/if}
      {:else}
      <span class="u-kpi-row">
        <span class="u-kpi-value">
          {item.value}{#if item.unit}<span class="u-kpi-unit">{item.unit}</span>{/if}
        </span>
        {#if item.delta !== undefined}
          <span
            class={['u-delta', good === true ? 'is-good' : good === false ? 'is-bad' : ''].filter(Boolean).join(' ')}
            title={item.period}
          >
            <span class="u-delta-box" aria-hidden="true">
              <Icon name="arrow-up-right" class={['u-delta-arrow', item.delta < 0 ? 'is-down' : ''].filter(Boolean).join(' ')} />
            </span>
            <span>{Math.abs(item.delta).toFixed(item.digits ?? 1)}{item.deltaUnit ?? '%'}</span>
            <span class="u-sr">{item.delta >= 0 ? 'up' : 'down'}{item.period ? ` ${item.period}` : ''}</span>
          </span>
        {/if}
      </span>
      {#if item.note}
        <span class="u-kpi-note">{item.note}</span>
      {/if}
      {#if hasTrends}
        <span class="u-kpi-spark" aria-hidden="true">
          {#if empty}
            <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none">
              <path class="u-kpi-spark-empty" d={EMPTY} />
            </svg>
            <span class="u-kpi-nodata">No data</span>
          {:else if item.trend && item.trend.length > 1}
            {@const p = path(item.trend, item.trendMin)}
            <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" style:--spark={tone}>
              <defs>
                <linearGradient id="{uid}-g{i}" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stop-color={tone} stop-opacity="0.28" />
                  <stop offset="1" stop-color={tone} stop-opacity="0" />
                </linearGradient>
              </defs>
              <path class="u-kpi-spark-area" d={p.area} fill="url(#{uid}-g{i})" />
              <path class="u-kpi-spark-line" d={p.line} />
            </svg>
          {/if}
        </span>
      {/if}
      {/if}
    </svelte:element>
  {/each}
</div>
