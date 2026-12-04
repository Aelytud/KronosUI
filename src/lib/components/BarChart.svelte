<script lang="ts">
  import type { BarDatum, ChartThreshold } from '../platform/types.js';
  import AsciiField from './AsciiField.svelte';
  import Skeleton from './Skeleton.svelte';

  interface Props {
    data: BarDatum[];
    every?: number;
    unit?: string;
    height?: number;
    label: string;
    series?: string;
    color?: string;
    thresholds?: ChartThreshold[];
    legend?: boolean;
    loading?: boolean;
    emptyTitle?: string;
    emptyDescription?: string;
  }

  let {
    data,
    every = 4,
    unit = '',
    height = 200,
    label,
    series = 'Value',
    color = 'var(--series-1)',
    thresholds = [],
    legend = true,
    loading = false,
    emptyTitle = 'No data recorded',
    emptyDescription = 'Buckets appear as requests are served.'
  }: Props = $props();

  const uid = $props.id();
  const SVG_W = 640;
  const PAD_L = 44;
  const PAD_R = 12;
  const PAD_T = 14;
  const PAD_B = 24;

  let hoverIdx = $state<number | null>(null);

  const plotW = $derived(SVG_W - PAD_L - PAD_R);
  const plotH = $derived(Math.max(70, height - PAD_T - PAD_B));

  const maxVal = $derived.by(() => {
    const raw = Math.max(
      1,
      ...data.map((d) => d.value),
      ...thresholds.map((t) => t.value)
    );
    const exp = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = Math.ceil(raw / exp / 4) * exp || 1;
    return Math.ceil(raw / (step || 1)) * (step || 1);
  });

  function yAt(v: number): number {
    return PAD_T + plotH - (v / (maxVal || 1)) * plotH;
  }

  const slotW = $derived(data.length > 0 ? plotW / data.length : plotW);
  const barW = $derived(Math.max(3, slotW * 0.8));

  function barTone(value: number): 'warning' | 'danger' | null {
    const sorted = thresholds.slice().sort((a, b) => b.value - a.value);
    for (const th of sorted) {
      if (value >= th.value) return th.tone;
    }
    return null;
  }

  const stats = $derived.by(() => {
    if (data.length === 0) return { mean: '–', max: '–', last: '–' };
    const values = data.map((d) => d.value);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const max = Math.max(...values);
    const last = values[values.length - 1] ?? 0;
    const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
    const u = unit ? ` ${unit}` : '';
    return { mean: `${fmt(mean)}${u}`, max: `${fmt(max)}${u}`, last: `${fmt(last)}${u}` };
  });

  const hoveredDatum = $derived(hoverIdx !== null ? data[hoverIdx] : undefined);
</script>

<div class={['u-chart', 'u-bars', 'is-live', hoverIdx !== null ? 'has-focus' : ''].filter(Boolean).join(' ')}>
  {#if loading}
    <div class="u-chart-skel" style:height="{height}px">
      {#each [0, 1, 2] as _}
        <div class="u-chart-skel-row"><Skeleton width={28} /><i></i></div>
      {/each}
      <Skeleton class="u-chart-skel-plot" height="45%" />
    </div>
  {:else if data.length === 0}
    <div class="u-chart-empty" style:height="{height}px">
      <AsciiField pattern="grain" fade="edges" />
      <p><b>{emptyTitle}</b> — {emptyDescription}</p>
    </div>
  {:else}
    <div style="position: relative;">
      <svg
        viewBox="0 0 {SVG_W} {height}"
        style="width: 100%; height: auto;"
        role="img"
        aria-label={label}
      >
        <defs>
          <linearGradient id="{uid}-bar-main" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color={color} stop-opacity="0.55" />
            <stop offset="100%" stop-color={color} stop-opacity="0.12" />
          </linearGradient>
          <linearGradient id="{uid}-bar-warn" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--warning)" stop-opacity="0.55" />
            <stop offset="100%" stop-color="var(--warning)" stop-opacity="0.12" />
          </linearGradient>
          <linearGradient id="{uid}-bar-danger" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--danger)" stop-opacity="0.55" />
            <stop offset="100%" stop-color="var(--danger)" stop-opacity="0.12" />
          </linearGradient>
        </defs>

        {#each thresholds as th}
          {@const ty = yAt(th.value)}
          <rect
            class="u-th-band is-{th.tone}"
            x={PAD_L}
            y={PAD_T}
            width={plotW}
            height={Math.max(0, ty - PAD_T)}
          />
        {/each}

        {#each [0, 0.5, 1] as f, idx}
          {@const val = Math.round(maxVal * f)}
          {@const y = yAt(val)}
          <line
            class={['u-grid', idx === 0 ? 'is-base' : ''].filter(Boolean).join(' ')}
            x1={PAD_L}
            x2={PAD_L + plotW}
            y1={y}
            y2={y}
          />
          <text class="u-axis" x={PAD_L - 6} y={y + 4} text-anchor="end">
            {val}{unit ? ` ${unit}` : ''}
          </text>
        {/each}

        {#each data as d, i}
          {@const bx = PAD_L + i * slotW + (slotW - barW) / 2}
          {@const by = yAt(d.value)}
          {@const bh = Math.max(1, yAt(0) - by)}
          {@const tone = barTone(d.value)}
          {@const edgeColor = tone ? `var(--${tone})` : color}
          {@const fillGrad = tone === 'danger' ? `${uid}-bar-danger` : tone === 'warning' ? `${uid}-bar-warn` : `${uid}-bar-main`}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <g
            class={['u-bar', hoverIdx === i ? 'is-hover' : ''].filter(Boolean).join(' ')}
            onmouseenter={() => (hoverIdx = i)}
            onmouseleave={() => (hoverIdx = null)}
          >
            <rect
              class={['u-bar-hit', hoverIdx === i ? 'is-on' : ''].filter(Boolean).join(' ')}
              x={PAD_L + i * slotW}
              y={PAD_T}
              width={slotW}
              height={plotH}
            />
            <rect
              class="u-bar-body"
              x={bx}
              y={by}
              width={barW}
              height={bh}
              fill="url(#{fillGrad})"
            />
            <path
              class="u-bar-edge"
              d="M{bx},{by} H{bx + barW}"
              style:stroke={edgeColor}
            />
          </g>
          {#if d.label && i % every === 0}
            <text class="u-axis" x={PAD_L + i * slotW + slotW / 2} y={height - 6} text-anchor="middle">
              {d.label}
            </text>
          {/if}
        {/each}

        {#each thresholds as th}
          {@const ty = yAt(th.value)}
          <g class="u-th is-{th.tone}">
            <line x1={PAD_L} x2={PAD_L + plotW} y1={ty} y2={ty} />
            {#if th.label}
              <text x={PAD_L + plotW - 4} y={ty - 4} text-anchor="end">{th.label}</text>
            {/if}
          </g>
        {/each}
      </svg>

      {#if hoverIdx !== null && hoveredDatum}
        {@const leftPct = ((PAD_L + hoverIdx * slotW + slotW / 2) / SVG_W) * 100}
        {@const flip = hoverIdx > data.length / 2}
        <div
          class="u-tip"
          style:top="10px"
          style:left={flip ? undefined : `calc(${leftPct}% + 8px)`}
          style:right={flip ? `calc(${100 - leftPct}% + 8px)` : undefined}
        >
          <div class="u-tip-title">{hoveredDatum.tip ?? hoveredDatum.label ?? `Bucket ${hoverIdx + 1}`}</div>
          <div class="u-tip-row">
            <span class="u-key" style:background={color}></span>
            <span>{series}</span>
            <b>{hoveredDatum.value}{unit ? ` ${unit}` : ''}</b>
          </div>
        </div>
      {/if}
    </div>

    {#if legend}
      <div class="u-bars-legend">
        <span class="u-bars-name">
          <span class="u-key" style:background={color}></span>
          <span>{series}</span>
        </span>
        <span class="u-bars-stat"><span>Mean</span>{stats.mean}</span>
        <span class="u-bars-stat"><span>Max</span>{stats.max}</span>
        <span class="u-bars-stat"><span>Last</span>{stats.last}</span>
      </div>
    {/if}
  {/if}
</div>
