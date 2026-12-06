<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import uPlot from 'uplot';
  import type { AreaSeries, ChartAnnotation, ChartThreshold } from '../platform/types.js';
  import AsciiField from './AsciiField.svelte';
  import Icon from './Icon.svelte';
  import ChartSkeleton from './ChartSkeleton.svelte';
  import { compact, fmtValue } from './chart-kit.js';
  import {
    alphaColor,
    calcSeriesStats,
    makeAreaFill,
    overlaysPlugin,
    publishCursor,
    readChartPalette,
    subscribeCursor,
    watchThemeChange,
    yAxisSize,
    type ChartPalettePreset,
    type ResolvedChartPalette,
    type SeriesStats
  } from './uplot-kit.js';

  type DrawStyle = 'line' | 'smooth' | 'step' | 'bars';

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
    /** Grafana linear segments by default, or monotone smooth curve when enabled. */
    smooth?: boolean;
    /** Explicit draw style override (`line` | `smooth` | `step` | `bars`). */
    drawStyle?: DrawStyle;
    /** UniFi bi-directional mirrored mode: series 0 above 0, series 1+ below 0. */
    mirrored?: boolean;
    /** Show compact mode-switcher + zoom indicator bar above the plot. */
    toolbar?: boolean;
    /** Cross-panel crosshair sync group (`false` to disable). */
    syncGroup?: string | false;
    /** Grafana series color palette preset. */
    palette?: ChartPalettePreset;
    loading?: boolean;
    emptyTitle?: string;
    emptyDescription?: string;
  }

  let {
    series,
    labels = [],
    tipLabel,
    unit = '',
    height = 230,
    label,
    thresholds = [],
    annotations = [],
    legend = 'table',
    fill = true,
    smooth = false,
    drawStyle,
    mirrored = false,
    toolbar = false,
    syncGroup = 'kronos',
    palette = 'classic',
    loading = false,
    emptyTitle = 'No telemetry yet',
    emptyDescription = 'Metrics appear once samples arrive.'
  }: Props = $props();

  const uid = $props.id();

  let chartRootEl = $state<HTMLDivElement | null>(null);
  let mountEl = $state<HTMLDivElement | null>(null);
  let plotHostEl = $state<HTMLDivElement | null>(null);
  let measuredW = $state(0);

  let modeOverride = $state<DrawStyle | null>(null);
  const activeStyle = $derived<DrawStyle>(modeOverride ?? drawStyle ?? (smooth ? 'smooth' : 'line'));

  let hidden = $state<Set<string>>(new Set());
  let hoveredSeries = $state<string | null>(null);

  let hoverIdx = $state<number | null>(null);
  let pointerY = $state(0);
  let pinned = $state(false);
  /** The pointer is over this chart (not a cursor synced from a sibling). */
  let hoverLocal = $state(false);
  let tipW = $state(0);
  let tipH = $state(0);
  let yReadout = $state<{ value: number; top: number } | null>(null);

  let zoomRange = $state<[number, number] | null>(null);

  const pointCount = $derived(Math.max(0, ...series.map((s) => s.data.length)));
  const hasData = $derived(series.some((s) => s.data.length > 0));
  const visLo = $derived(zoomRange ? Math.max(0, Math.floor(zoomRange[0])) : 0);
  const visHi = $derived(zoomRange ? Math.min(Math.max(0, pointCount - 1), Math.ceil(zoomRange[1])) : Math.max(0, pointCount - 1));
  const isZoomed = $derived(
    zoomRange !== null && pointCount > 2 && (visLo > 0 || visHi < pointCount - 1)
  );

  let resolvedPal = $state<ResolvedChartPalette>(readChartPalette(null));
  let uInst: uPlot | null = null;
  let axisW = $state(48);
  let lastStructureKey = '';
  let syncingExternal = false;

  function colorOf(s: AreaSeries, i: number): string {
    if (s.color) return s.color;
    if (s.muted) return resolvedPal.dataMuted;
    return resolvedPal.series[i % 5]!;
  }

  function cssColorVar(s: AreaSeries, i: number): string {
    if (s.color) return s.color;
    if (s.muted) return 'var(--data-muted)';
    return `var(--series-${(i % 5) + 1})`;
  }

  function buildAlignedData(): uPlot.AlignedData {
    const n = pointCount;
    const x = Array.from({ length: n }, (_, i) => i);
    const ys = series.map((s, si) => {
      const sign = mirrored && si >= 1 ? -1 : 1;
      const arr = new Array<number | null>(n);
      for (let i = 0; i < n; i++) {
        const v = s.data[i];
        arr[i] = typeof v === 'number' && Number.isFinite(v) ? v * sign : null;
      }
      return arr;
    });
    return [x, ...ys];
  }

  function pathBuilderFor(style: DrawStyle): uPlot.Series.PathBuilder | undefined {
    const p = uPlot.paths;
    if (style === 'smooth' && p.spline) return p.spline();
    if (style === 'step' && p.stepped) return p.stepped({ align: 1 });
    if (style === 'bars' && p.bars) return p.bars({ size: [0.7, 22], radius: 0.08 });
    return p.linear ? p.linear() : undefined;
  }

  function refreshPalette(): void {
    resolvedPal = readChartPalette(chartRootEl);
    uInst?.redraw();
  }

  function buildPlot(): void {
    if (!mountEl || !hasData || pointCount === 0) return;
    uInst?.destroy();
    uInst = null;

    resolvedPal = readChartPalette(chartRootEl);
    const width = Math.max(260, measuredW || mountEl.clientWidth || 640);
    const allVals = [...series.flatMap((s) => s.data), ...thresholds.map((t) => t.value)];
    const yAxisW = yAxisSize(allVals, unit, mirrored);
    axisW = yAxisW;
    const styleNow = activeStyle;
    const paths = pathBuilderFor(styleNow);

    const seriesOpts: uPlot.Series[] = [
      { label: 'Time' },
      ...series.map((s, i) => {
        const isNeg = mirrored && i >= 1;
        const getColor = () => {
          const base = colorOf(s, i);
          if (hoveredSeries !== null && hoveredSeries !== s.name) return alphaColor(base, 0.16);
          return base;
        };
        const widthPx = hoveredSeries === s.name ? 2.25 : s.muted ? 1.25 : styleNow === 'bars' ? 1 : 1.75;
        return {
          label: s.name,
          show: !hidden.has(s.name),
          stroke: () => getColor(),
          width: widthPx,
          dash: s.muted ? [4, 4] : undefined,
          paths,
          fill:
            fill && !s.muted
              ? styleNow === 'bars'
                ? () => alphaColor(getColor(), hoveredSeries !== null && hoveredSeries !== s.name ? 0.12 : 0.7)
                : makeAreaFill(getColor, series.length <= 1 ? 0.25 : 0.16, 0.01, isNeg)
              : undefined,
          points: {
            show: false,
            size: 7,
            width: 2,
            stroke: () => resolvedPal.bg1,
            fill: () => colorOf(s, i)
          }
        };
      })
    ];

    const opts: uPlot.Options = {
      width,
      height,
      legend: { show: false },
      padding: [10, 18, 0, 0],
      cursor: {
        drag: { x: true, y: false, setScale: true },
        focus: { prox: 28 },
        points: {
          size: 7,
          width: 2,
          stroke: () => resolvedPal.bg1,
          fill: (u, si) => {
            const s = series[si - 1];
            return s ? colorOf(s, si - 1) : resolvedPal.inverse;
          }
        }
      },
      scales: {
        x: { time: false },
        y: {
          auto: true,
          range: (_u, min, max) => {
            if (mirrored) {
              // UniFi: each direction gets the room it needs, so a small upload
              // doesn't waste half the plot. Keep at least 25 % for the lower side.
              const up = Math.max(max, ...thresholds.map((t) => t.value * 1.05), 1);
              const down = Math.max(Math.abs(Math.min(min, 0)), up * 0.25);
              return [-down * 1.1, up * 1.08];
            }
            const lo = Math.min(0, min);
            const hi = Math.max(max, ...thresholds.map((t) => t.value * 1.05), 1);
            return [lo, hi * 1.06];
          }
        }
      },
      axes: [
        {
          stroke: () => resolvedPal.inkMuted,
          font: `400 11.5px ${resolvedPal.fontSans}`,
          gap: 6,
          size: 26,
          grid: {
            show: true,
            stroke: () => alphaColor(resolvedPal.ink, 0.055),
            width: 1
          },
          ticks: {
            show: true,
            stroke: () => alphaColor(resolvedPal.ink, 0.12),
            width: 1,
            size: 4
          },
          splits: (u) => {
            const min = Math.max(0, Math.ceil(u.scales.x?.min ?? 0));
            const max = Math.min(pointCount - 1, Math.floor(u.scales.x?.max ?? pointCount - 1));
            const span = Math.max(1, max - min);
            const targetCols = Math.max(3, Math.floor((width - yAxisW) / 86));
            const step = Math.max(1, Math.ceil(span / targetCols));
            const out: number[] = [];
            for (let i = min; i <= max; i += step) out.push(i);
            return out;
          },
          values: (_u, splits) => splits.map((v) => labels[Math.round(v)] ?? '')
        },
        {
          stroke: () => resolvedPal.inkMuted,
          font: `400 11.5px ${resolvedPal.fontSans}`,
          gap: 8,
          size: yAxisW,
          grid: {
            show: true,
            stroke: () => alphaColor(resolvedPal.ink, 0.08),
            width: 1
          },
          ticks: { show: false },
          values: (_u, splits) =>
            splits.map((v) => {
              const av = mirrored ? Math.abs(v) : v;
              if (av === 0) return `0${unit ? ` ${unit}` : ''}`;
              return `${compact(av)}${unit ? ` ${unit}` : ''}`;
            })
        }
      ],
      series: seriesOpts,
      plugins: [
        overlaysPlugin({
          getPalette: () => resolvedPal,
          getThresholds: () => thresholds,
          getAnnotations: () => annotations,
          getUnit: () => unit,
          getMirrored: () => mirrored
        })
      ],
      hooks: {
        setCursor: [
          (u) => {
            if (pinned) return;
            const idx = u.cursor.idx;
            const valid = typeof idx === 'number' && idx >= 0 && idx < pointCount ? idx : null;
            hoverIdx = valid;
            if (!syncingExternal) hoverLocal = valid !== null;
            if (typeof u.cursor.top === 'number' && u.cursor.top >= 0) {
              pointerY = u.cursor.top;
              const yVal = u.posToVal(u.cursor.top, 'y');
              const bboxTopCss = u.bbox.top / (window.devicePixelRatio || 1);
              const bboxHCss = u.bbox.height / (window.devicePixelRatio || 1);
              if (u.cursor.top >= 0 && u.cursor.top <= bboxHCss) {
                yReadout = { value: mirrored ? Math.abs(yVal) : yVal, top: bboxTopCss + u.cursor.top };
              } else {
                yReadout = null;
              }
            } else {
              yReadout = null;
            }
            if (!syncingExternal) publishCursor(syncGroup, uid, valid);
          }
        ],
        setScale: [
          (u, key) => {
            if (key !== 'x') return;
            const mn = u.scales.x?.min ?? 0;
            const mx = u.scales.x?.max ?? pointCount - 1;
            if (mn <= 0.5 && mx >= pointCount - 1.5) zoomRange = null;
            else zoomRange = [mn, mx];
          }
        ]
      }
    };

    mountEl.innerHTML = '';
    uInst = new uPlot(opts, buildAlignedData(), mountEl);
    lastStructureKey = `${series.map((s) => `${s.name}:${Boolean(s.muted)}`).join('|')}::${styleNow}::${mirrored}::${palette}::${height}::${fill}`;
  }

  function resetZoom(): void {
    zoomRange = null;
    if (uInst && pointCount > 0) {
      uInst.setScale('x', { min: 0, max: pointCount - 1 });
    }
  }

  // Lifecycle: create once or rebuild only on structural changes; live ticks use setData().
  $effect(() => {
    void series;
    void labels;
    void thresholds;
    void annotations;
    void activeStyle;
    void mirrored;
    void palette;
    void height;
    void fill;
    void loading;

    if (loading || !hasData || !mountEl) {
      if (uInst) {
        uInst.destroy();
        uInst = null;
        lastStructureKey = '';
      }
      return;
    }

    const structKey = `${series.map((s) => `${s.name}:${Boolean(s.muted)}`).join('|')}::${activeStyle}::${mirrored}::${palette}::${height}::${fill}`;
    untrack(() => {
      if (!uInst || structKey !== lastStructureKey) {
        buildPlot();
      } else {
        uInst.setData(buildAlignedData(), !isZoomed);
      }
    });
  });

  // Resize cleanly without rebuilding
  $effect(() => {
    const w = measuredW;
    if (!uInst || w <= 0) return;
    untrack(() => {
      uInst?.setSize({ width: Math.max(260, w), height });
    });
  });

  // Redraw when hoveredSeries or hidden changes
  $effect(() => {
    void hoveredSeries;
    const h = hidden;
    untrack(() => {
      if (!uInst) return;
      series.forEach((s, i) => uInst?.setSeries(i + 1, { show: !h.has(s.name) }));
      uInst.redraw();
    });
  });

  onMount(() => {
    const stopTheme = watchThemeChange(() => {
      refreshPalette();
    });
    const stopSync = subscribeCursor(syncGroup, (src, idx) => {
      if (src === uid || !uInst || pinned) return;
      syncingExternal = true;
      hoverLocal = false;
      try {
        if (idx === null || idx < 0 || idx >= pointCount) {
          uInst.setCursor({ left: -10, top: -10 }, false);
          hoverIdx = null;
          yReadout = null;
        } else {
          const left = uInst.valToPos(idx, 'x');
          uInst.setCursor({ left, top: -1 }, false);
          hoverIdx = idx;
          yReadout = null;
        }
      } finally {
        syncingExternal = false;
      }
    });
    return () => {
      stopTheme();
      stopSync();
    };
  });

  onDestroy(() => {
    uInst?.destroy();
    uInst = null;
  });

  /* ---------- Tooltip & click-to-pin ---------- */
  function onPlotClick(): void {
    if (pinned) {
      pinned = false;
      return;
    }
    if (hoverIdx !== null) pinned = true;
  }

  function onPlotDoubleClick(): void {
    pinned = false;
    resetZoom();
  }

  function onPlotLeave(): void {
    hoverLocal = false;
    if (!pinned) {
      hoverIdx = null;
      yReadout = null;
      publishCursor(syncGroup, uid, null);
    }
  }

  function onWindowDown(event: PointerEvent): void {
    if (pinned && plotHostEl && !plotHostEl.contains(event.target as Node)) {
      pinned = false;
      hoverIdx = null;
      yReadout = null;
    }
  }

  function onWindowKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (pinned) {
        pinned = false;
        hoverIdx = null;
      } else if (isZoomed) {
        resetZoom();
      }
    }
  }

  const hoverRows = $derived.by(() => {
    if (hoverIdx === null) return [];
    const idx = hoverIdx;
    return series
      .map((s, i) => ({ s, i, val: s.data[idx] }))
      .filter((r) => !hidden.has(r.s.name) && r.val !== undefined)
      .map((r) => ({
        name: r.s.name,
        color: cssColorVar(r.s, r.i),
        muted: Boolean(r.s.muted),
        dir: mirrored ? (r.i === 0 ? 'arrow-down' : 'arrow-up') : '',
        val: r.val as number
      }))
      .sort((a, b) => b.val - a.val);
  });

  const activeName = $derived.by(() => {
    if (hoveredSeries) return hoveredSeries;
    if (!uInst || hoverIdx === null) return null;
    const hoveredVal = uInst.posToVal(pointerY, 'y');
    const targetVal = mirrored ? Math.abs(hoveredVal) : hoveredVal;
    let best: string | null = null;
    let dist = Infinity;
    for (const r of hoverRows) {
      const d = Math.abs(r.val - targetVal);
      if (d < dist) {
        dist = d;
        best = r.name;
      }
    }
    return best;
  });

  const crossed = $derived.by(() => {
    const top = hoverRows[0]?.val;
    return top === undefined ? [] : thresholds.filter((t) => top >= t.value);
  });

  const tipPos = $derived.by(() => {
    if (hoverIdx === null || !uInst) return { x: 0, y: 0 };
    const bboxLeftCss = uInst.bbox.left / (window.devicePixelRatio || 1);
    const bboxTopCss = uInst.bbox.top / (window.devicePixelRatio || 1);
    const hx = bboxLeftCss + uInst.valToPos(hoverIdx, 'x');
    const w = measuredW || 640;
    const right = hx + 16 + tipW <= w;
    const x = right ? hx + 16 : hx - 16 - tipW;
    const y = Math.max(4, Math.min(height - tipH, bboxTopCss + pointerY - tipH / 2));
    return { x: Math.max(4, x), y };
  });

  /* ---------- Legend table (dynamically recomputed for zoomed window) ---------- */
  type SortKey = 'min' | 'mean' | 'p95' | 'max' | 'last';
  let sortKey = $state<SortKey | null>(null);
  let sortDir = $state<'desc' | 'asc'>('desc');

  const legendRows = $derived.by(() => {
    const lo = visLo;
    const hi = visHi;
    const rows = series.map((s, i) => ({
      s,
      i,
      st: calcSeriesStats(s.data, lo, hi)
    }));
    if (!sortKey) return rows;
    const k = sortKey;
    const sign = sortDir === 'desc' ? -1 : 1;
    return rows.slice().sort((a, b) => sign * ((a.st[k] ?? -Infinity) - (b.st[k] ?? -Infinity)));
  });

  function sortBy(k: SortKey): void {
    if (sortKey !== k) {
      sortKey = k;
      sortDir = 'desc';
    } else if (sortDir === 'desc') sortDir = 'asc';
    else sortKey = null;
  }

  function toggleSeries(name: string, event: MouseEvent | KeyboardEvent): void {
    const next = new Set(hidden);
    if (event.ctrlKey || event.metaKey) {
      if (next.has(name)) next.delete(name);
      else next.add(name);
      if (next.size === series.length) next.clear();
    } else {
      const isolated = !next.has(name) && series.every((o) => o.name === name || next.has(o.name));
      next.clear();
      if (!isolated) for (const s of series) if (s.name !== name) next.add(s.name);
    }
    hidden = next;
  }

  const COLS: { key: SortKey; label: string }[] = [
    { key: 'min', label: 'Min' },
    { key: 'mean', label: 'Mean' },
    { key: 'p95', label: 'p95' },
    { key: 'max', label: 'Max' },
    { key: 'last', label: 'Last' }
  ];

  const MODES: { id: DrawStyle; label: string }[] = [
    { id: 'line', label: 'Line' },
    { id: 'smooth', label: 'Smooth' },
    { id: 'step', label: 'Step' },
    { id: 'bars', label: 'Bars' }
  ];
</script>

<svelte:window onpointerdown={onWindowDown} onkeydown={onWindowKey} />

<div
  bind:this={chartRootEl}
  class={['u-chart', 'u-ts', 'is-live', hoverIdx !== null && 'is-hovering', pinned && 'is-pinned', hoveredSeries && 'has-focus'].filter(Boolean).join(' ')}
  data-palette={palette}
  bind:clientWidth={measuredW}
>
  {#if loading}
    <ChartSkeleton kind={mirrored ? 'mirror' : 'line'} {height} series={Math.max(1, series.length)} legend={legend === 'table' ? 'table' : false} />
  {:else if !hasData}
    <div class="u-chart-empty" style:height="{height}px">
      <AsciiField pattern="grain" fade="edges" />
      <p><b>{emptyTitle}</b> — {emptyDescription}</p>
    </div>
  {:else}
    {#if toolbar}
      <div class="u-chart-bar">
        <div class="u-chart-modes" role="group" aria-label="Chart style">
          {#each MODES as m}
            <button
              type="button"
              class={['u-chart-mode', activeStyle === m.id && 'is-on'].filter(Boolean).join(' ')}
              aria-pressed={activeStyle === m.id}
              onclick={() => (modeOverride = m.id)}
            >
              {m.label}
            </button>
          {/each}
        </div>
      </div>
    {/if}

    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div
      class="u-ts-plot"
      bind:this={plotHostEl}
      onpointerleave={onPlotLeave}
      onclick={onPlotClick}
      ondblclick={onPlotDoubleClick}
    >
      <div class="u-uplot-host" bind:this={mountEl} role="img" aria-label={label}></div>

      {#if isZoomed}
        <div class="u-chart-zoom" style:left="{axisW + 8}px">
          <span class="u-chart-zoom-info">{labels[visLo] ?? ''} – {labels[visHi] ?? ''}</span>
          <button type="button" class="u-chart-reset" onclick={resetZoom}>Reset zoom</button>
        </div>
      {/if}

      {#if yReadout && hoverIdx !== null && (hoverLocal || pinned)}
        <span class="u-yaxis-pill" style:top="{yReadout.top.toFixed(0)}px" style:width="{Math.max(0, axisW - 4)}px">
          {compact(Math.abs(yReadout.value) >= 10 ? Math.round(yReadout.value) : Number(yReadout.value.toFixed(1)))}{unit ? ` ${unit}` : ''}
        </span>
      {/if}

      {#if hoverIdx !== null && (hoverLocal || pinned) && hoverRows.length > 0}
        <div
          class={['u-viz-tip', pinned && 'is-pinned']}
          bind:offsetWidth={tipW}
          bind:offsetHeight={tipH}
          style:transform="translate3d({tipPos.x.toFixed(0)}px, {tipPos.y.toFixed(0)}px, 0)"
          role="tooltip"
        >
          <div class="u-viz-tip-head">
            {tipLabel ? tipLabel(hoverIdx) : (labels[hoverIdx] ?? `Sample ${hoverIdx + 1}`)}
          </div>
          <div class="u-viz-tip-body">
            {#each hoverRows as row (row.name)}
              <div class={['u-viz-tip-row', activeName === row.name && 'is-active']}>
                <span class={['u-viz-key', row.muted && 'is-dashed']} style:--key={row.color}></span>
                <span class="u-viz-tip-name">{#if row.dir}<Icon name={row.dir === 'arrow-down' ? 'arrow-down' : 'arrow-up'} size={12} class="u-dir-icon" />{/if}{row.name}</span>
                <span class="u-viz-tip-val">{fmtValue(row.val, unit)}</span>
              </div>
            {/each}
          </div>
          {#each crossed as th}
            <div class="u-viz-tip-th is-{th.tone}">{th.label ?? th.tone} ≥ {fmtValue(th.value, unit)}</div>
          {/each}
          {#if pinned}
            <div class="u-viz-tip-foot">Pinned · click or Esc to release</div>
          {/if}
        </div>
      {/if}
    </div>

    {#if legend === 'table'}
      <table class="u-ts-legend">
        <thead>
          <tr>
            <th scope="col">Name</th>
            {#each COLS as col}
              <th scope="col" aria-sort={sortKey === col.key ? (sortDir === 'desc' ? 'descending' : 'ascending') : 'none'}>
                <button type="button" class={['u-ts-sort', sortKey === col.key && 'is-on']} onclick={() => sortBy(col.key)}>
                  {col.label}
                  <svg viewBox="0 0 10 10" aria-hidden="true" class={['u-ts-caret', sortKey === col.key && sortDir === 'asc' && 'is-asc']}>
                    <path d="M2.5 4 5 6.5 7.5 4" />
                  </svg>
                </button>
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each legendRows as { s, i, st } (s.name)}
            <tr
              class={[hidden.has(s.name) && 'is-off', hoveredSeries === s.name && 'is-focus']}
              tabindex="0"
              onmouseenter={() => (hoveredSeries = hidden.has(s.name) ? null : s.name)}
              onmouseleave={() => (hoveredSeries = null)}
              onclick={(e) => toggleSeries(s.name, e)}
              onkeydown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleSeries(s.name, e);
                }
              }}
            >
              <td>
                <span class="u-ts-name">
                  <span class={['u-viz-key', s.muted && 'is-dashed']} style:--key={cssColorVar(s, i)}></span>
                  <span>{#if mirrored}<Icon name={i === 0 ? 'arrow-down' : 'arrow-up'} size={12} class="u-dir-icon" />{/if}{s.name}</span>
                </span>
              </td>
              <td>{fmtValue(st.min, unit)}</td>
              <td>{fmtValue(st.mean, unit)}</td>
              <td>{fmtValue(st.p95, unit)}</td>
              <td>{fmtValue(st.max, unit)}</td>
              <td>{fmtValue(st.last, unit)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  {/if}
</div>
