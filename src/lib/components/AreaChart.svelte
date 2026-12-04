<script lang="ts">
  import type { AreaSeries, ChartAnnotation, ChartThreshold } from '../platform/types.js';
  import AsciiField from './AsciiField.svelte';
  import Skeleton from './Skeleton.svelte';

  interface Props {
    series: AreaSeries[];
    labels?: string[];
    tipLabel?: (index: number) => string;
    unit?: string;
    height?: number;
    label: string;
    thresholds?: ChartThreshold[];
    annotations?: ChartAnnotation[];
    legend?: 'table' | false;
    fill?: boolean;
    loading?: boolean;
    emptyTitle?: string;
    emptyDescription?: string;
  }

  let {
    series,
    labels = [],
    tipLabel,
    unit = '',
    height = 220,
    label,
    thresholds = [],
    annotations = [],
    legend = 'table',
    fill = true,
    loading = false,
    emptyTitle = 'No telemetry yet',
    emptyDescription = 'Metrics appear once samples arrive.'
  }: Props = $props();

  const uid = $props.id();
  const SVG_W = 680;
  const PAD_L = 48;
  const PAD_R = 14;
  const PAD_T = 14;
  const PAD_B = 26;

  let hidden = $state<Set<string>>(new Set());
  let hoveredSeries = $state<string | null>(null);
  let hoverIdx = $state<number | null>(null);
  let wrapEl = $state<HTMLDivElement | null>(null);

  const visibleSeries = $derived(series.filter((s) => !hidden.has(s.name)));
  const pointCount = $derived(Math.max(0, ...series.map((s) => s.data.length)));
  const hasData = $derived(series.some((s) => s.data.length > 0));

  function seriesColor(s: AreaSeries, originalIndex: number): string {
    if (s.color) return s.color;
    if (s.muted) return 'var(--data-muted)';
    const slot = (originalIndex % 5) + 1;
    return `var(--series-${slot})`;
  }

  const yBounds = $derived.by(() => {
    const vals: number[] = [];
    for (const s of visibleSeries.length > 0 ? visibleSeries : series) {
      for (const v of s.data) vals.push(v);
    }
    for (const th of thresholds) vals.push(th.value);
    const rawMax = vals.length > 0 ? Math.max(...vals) : 100;
    const rawMin = vals.length > 0 ? Math.min(0, ...vals) : 0;
    const span = Math.max(1, rawMax - rawMin);
    const step = niceStep(span / 4);
    const max = Math.ceil(rawMax / step) * step;
    const min = Math.floor(rawMin / step) * step;
    return { min, max: Math.max(max, min + step), step };
  });

  function niceStep(raw: number): number {
    const exp = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 0.001))));
    const f = raw / exp;
    const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return nice * exp;
  }

  const plotW = $derived(SVG_W - PAD_L - PAD_R);
  const plotH = $derived(Math.max(80, height - PAD_T - PAD_B));

  function xAt(i: number): number {
    if (pointCount <= 1) return PAD_L;
    return PAD_L + (i / (pointCount - 1)) * plotW;
  }

  function yAt(v: number): number {
    const { min, max } = yBounds;
    const ratio = (v - min) / (max - min || 1);
    return PAD_T + plotH - ratio * plotH;
  }

  const yTicks = $derived.by(() => {
    const out: number[] = [];
    for (let v = yBounds.min; v <= yBounds.max + yBounds.step * 0.001; v += yBounds.step) {
      out.push(Number(v.toFixed(4)));
    }
    return out;
  });

  const xTickIndices = $derived.by(() => {
    if (pointCount <= 1) return pointCount === 1 ? [0] : [];
    const desired = 5;
    const step = Math.max(1, Math.floor((pointCount - 1) / desired));
    const indices: number[] = [];
    for (let i = 0; i < pointCount; i += step) indices.push(i);
    if (indices[indices.length - 1] !== pointCount - 1) indices.push(pointCount - 1);
    return indices;
  });

  function linePath(data: number[]): string {
    return data
      .map((v, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`)
      .join(' ');
  }

  function areaPath(data: number[]): string {
    if (data.length === 0) return '';
    const baseY = yAt(yBounds.min).toFixed(1);
    const firstX = xAt(0).toFixed(1);
    const lastX = xAt(data.length - 1).toFixed(1);
    return `${linePath(data)} L${lastX},${baseY} L${firstX},${baseY} Z`;
  }

  function statsOf(data: number[]): { min: string; mean: string; max: string; last: string } {
    if (data.length === 0) return { min: '–', mean: '–', max: '–', last: '–' };
    const min = Math.min(...data);
    const max = Math.max(...data);
    const mean = data.reduce((a, b) => a + b, 0) / data.length;
    const last = data[data.length - 1] ?? 0;
    const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
    const u = unit ? ` ${unit}` : '';
    return {
      min: `${fmt(min)}${u}`,
      mean: `${fmt(mean)}${u}`,
      max: `${fmt(max)}${u}`,
      last: `${fmt(last)}${u}`
    };
  }

  function toggleSeries(name: string, event: MouseEvent): void {
    const next = new Set(hidden);
    if (event.ctrlKey || event.metaKey) {
      if (next.has(name)) next.delete(name);
      else next.add(name);
    } else {
      const others = series.filter((s) => s.name !== name);
      const onlyThisVisible = !next.has(name) && others.every((o) => next.has(o.name));
      if (onlyThisVisible) {
        next.clear();
      } else {
        for (const s of series) {
          if (s.name === name) next.delete(s.name);
          else next.add(s.name);
        }
      }
    }
    hidden = next;
  }

  function handlePointerMove(event: MouseEvent): void {
    if (!wrapEl || pointCount === 0) return;
    const svg = wrapEl.querySelector('svg');
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((event.clientX - rect.left) / rect.width) * SVG_W;
    const clamped = Math.max(PAD_L, Math.min(PAD_L + plotW, relX));
    const ratio = (clamped - PAD_L) / (plotW || 1);
    hoverIdx = Math.round(ratio * Math.max(0, pointCount - 1));
  }

  const hoverRows = $derived.by(() => {
    if (hoverIdx === null) return [];
    const idx = hoverIdx;
    return series
      .map((s, i) => ({
        name: s.name,
        color: seriesColor(s, i),
        muted: Boolean(s.muted),
        val: s.data[idx]
      }))
      .filter((r) => !hidden.has(r.name) && r.val !== undefined)
      .sort((a, b) => (b.val ?? 0) - (a.val ?? 0));
  });

  const crossedThresholds = $derived.by(() => {
    if (hoverRows.length === 0) return [];
    const topVal = hoverRows[0]?.val ?? -Infinity;
    return thresholds.filter((th) => topVal >= th.value);
  });

  const flipTip = $derived(hoverIdx !== null && pointCount > 1 && hoverIdx > pointCount / 2);
</script>

<div class="u-chart is-live" bind:this={wrapEl}>
  {#if loading}
    <div class="u-chart-skel" style:height="{height}px">
      {#each [0, 1, 2, 3] as _}
        <div class="u-chart-skel-row">
          <Skeleton width={30} />
          <i></i>
        </div>
      {/each}
      <Skeleton class="u-chart-skel-plot" height="42%" />
    </div>
  {:else if !hasData}
    <div class="u-chart-empty" style:height="{height}px">
      <AsciiField pattern="grain" fade="edges" />
      <p><b>{emptyTitle}</b> — {emptyDescription}</p>
    </div>
  {:else}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      style="position: relative;"
      onmousemove={handlePointerMove}
      onmouseleave={() => (hoverIdx = null)}
    >
      <svg
        viewBox="0 0 {SVG_W} {height}"
        style="width: 100%; height: auto;"
        role="img"
        aria-label={label}
      >
        <defs>
          {#each series as s, i}
            {@const c = seriesColor(s, i)}
            <linearGradient id="{uid}-g-{i}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color={c} stop-opacity={series.length === 1 ? 0.22 : 0.14} />
              <stop offset="100%" stop-color={c} stop-opacity="0" />
            </linearGradient>
          {/each}
        </defs>

        <!-- Threshold bands -->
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

        <!-- Horizontal grid & Y ticks -->
        {#each yTicks as tick, idx}
          {@const y = yAt(tick)}
          <line
            class={['u-grid', idx === 0 ? 'is-base' : ''].filter(Boolean).join(' ')}
            x1={PAD_L}
            x2={PAD_L + plotW}
            y1={y}
            y2={y}
          />
          <text class="u-axis" x={PAD_L - 8} y={y + 4} text-anchor="end">
            {tick}{unit ? ` ${unit}` : ''}
          </text>
        {/each}

        <!-- Vertical dotted guides & X labels -->
        {#each xTickIndices as i}
          {@const x = xAt(i)}
          <line class="u-grid is-v" x1={x} x2={x} y1={PAD_T} y2={PAD_T + plotH} />
          {#if labels[i]}
            <text class="u-axis" x={x} y={height - 6} text-anchor="middle">{labels[i]}</text>
          {/if}
        {/each}

        <!-- Annotations -->
        {#each annotations as ann}
          {@const ax = xAt(ann.at)}
          <g class="u-annot">
            <line x1={ax} x2={ax} y1={PAD_T} y2={PAD_T + plotH} />
            <path d="M{ax - 3},{PAD_T} L{ax + 3},{PAD_T} L{ax},{PAD_T + 5} Z" />
            {#if ann.label}
              <text x={ax + 5} y={PAD_T + 10}>{ann.label}</text>
            {/if}
          </g>
        {/each}

        <!-- Series lines & washes -->
        {#each series as s, i}
          {#if !hidden.has(s.name)}
            {@const c = seriesColor(s, i)}
            {@const dimmed = hoveredSeries !== null && hoveredSeries !== s.name}
            <g class={['u-ts-series', dimmed ? 'is-dim' : ''].filter(Boolean).join(' ')}>
              {#if fill && !s.muted}
                <path class="u-area" d={areaPath(s.data)} fill="url(#{uid}-g-{i})" />
              {/if}
              <path
                class={['u-line', s.muted ? 'is-muted' : ''].filter(Boolean).join(' ')}
                d={linePath(s.data)}
                style:stroke={c}
              />
            </g>
          {/if}
        {/each}

        <!-- Threshold lines -->
        {#each thresholds as th}
          {@const ty = yAt(th.value)}
          <g class="u-th is-{th.tone}">
            <line x1={PAD_L} x2={PAD_L + plotW} y1={ty} y2={ty} />
            {#if th.label}
              <text x={PAD_L + plotW - 4} y={ty - 4} text-anchor="end">{th.label}</text>
            {/if}
          </g>
        {/each}

        <!-- Hover crosshair & dots -->
        {#if hoverIdx !== null}
          {@const hx = xAt(hoverIdx)}
          <line class="u-crosshair" x1={hx} x2={hx} y1={PAD_T} y2={PAD_T + plotH} />
          {#each series as s, i}
            {#if !hidden.has(s.name) && s.data[hoverIdx] !== undefined}
              {@const hy = yAt(s.data[hoverIdx] ?? 0)}
              <circle
                class={['u-hover-dot', s.muted ? 'is-muted' : ''].filter(Boolean).join(' ')}
                cx={hx}
                cy={hy}
                r="3.5"
                fill={seriesColor(s, i)}
              />
            {/if}
          {/each}
        {/if}
      </svg>

      {#if hoverIdx !== null && hoverRows.length > 0}
        {@const leftPct = (xAt(hoverIdx) / SVG_W) * 100}
        <div
          class="u-tip"
          style:top="12px"
          style:left={flipTip ? undefined : `calc(${leftPct}% + 10px)`}
          style:right={flipTip ? `calc(${100 - leftPct}% + 10px)` : undefined}
        >
          <div class="u-tip-title">
            {tipLabel ? tipLabel(hoverIdx) : (labels[hoverIdx] ?? `Sample ${hoverIdx + 1}`)}
          </div>
          {#each hoverRows as row}
            <div class="u-tip-row">
              <span
                class={['u-key', row.muted ? 'is-dashed' : ''].filter(Boolean).join(' ')}
                style:background={row.muted ? undefined : row.color}
              ></span>
              <span>{row.name}</span>
              <b>{Number.isInteger(row.val) ? row.val : row.val?.toFixed(1)}{unit ? ` ${unit}` : ''}</b>
            </div>
          {/each}
          {#each crossedThresholds as th}
            <div class="u-tip-th is-{th.tone}">
              {th.label ?? th.tone}: ≥ {th.value}{unit ? ` ${unit}` : ''}
            </div>
          {/each}
        </div>
      {/if}
    </div>

    {#if legend === 'table'}
      <table class="u-ts-legend">
        <thead>
          <tr>
            <th>Series</th>
            <th>Min</th>
            <th>Mean</th>
            <th>Max</th>
            <th>Last</th>
          </tr>
        </thead>
        <tbody>
          {#each series as s, i}
            {@const st = statsOf(s.data)}
            {@const isOff = hidden.has(s.name)}
            <tr
              class={isOff ? 'is-off' : ''}
              onmouseenter={() => (hoveredSeries = s.name)}
              onmouseleave={() => (hoveredSeries = null)}
              onclick={(e) => toggleSeries(s.name, e)}
            >
              <td>
                <span class="u-ts-name">
                  <span
                    class={['u-key', s.muted ? 'is-dashed' : ''].filter(Boolean).join(' ')}
                    style:background={s.muted ? undefined : seriesColor(s, i)}
                  ></span>
                  <span>{s.name}</span>
                </span>
              </td>
              <td>{st.min}</td>
              <td>{st.mean}</td>
              <td>{st.max}</td>
              <td>{st.last}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  {/if}
</div>
