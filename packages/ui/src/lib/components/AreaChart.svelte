<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import uPlot from 'uplot';
  import type { AreaSeries, ChartAnnotation, ChartThreshold } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import ChartSkeleton from './ChartSkeleton.svelte';
  import { formatUnit } from './chart-kit.js';
  import {
    alphaColor,
    calcSeriesStats,
    makeAreaFill,
    overlaysPlugin,
    publishCursor,
    publishZoom,
    readChartPalette,
    resolveSeriesColor,
    subscribeCursor,
    subscribeZoom,
    toSeriesCssVar,
    watchThemeChange,
    yAxisSize,
    type ChartPalettePreset,
    type ResolvedChartPalette
  } from './uplot-kit.js';

  type DrawStyle = 'line' | 'smooth' | 'step' | 'bars';
  type LegendMode = 'table' | 'list' | 'right' | false;
  type TooltipMode = 'all' | 'single';

  interface Props {
    series: AreaSeries[];
    labels?: string[];
    tipLabel?: (index: number) => string;
    unit?: string;
    height?: number;
    label: string;
    thresholds?: ChartThreshold[];
    annotations?: ChartAnnotation[];
    legend?: LegendMode;
    fill?: boolean;
    /** Grafana linear segments by default, or monotone smooth curve when enabled. */
    smooth?: boolean;
    /** Explicit draw style override (`line` | `smooth` | `step` | `bars`). */
    drawStyle?: DrawStyle;
    /** Stack visible non-muted series cumulatively (Grafana stacking). */
    stacked?: boolean;
    /** Tooltip mode: all visible series or only the closest hovered series. */
    tooltipMode?: TooltipMode;
    /** Point markers on samples: auto shows them when <= 24 visible points. */
    points?: 'never' | 'auto' | 'always';
    /** Fixed or floor/ceiling Y bounds (e.g. yMin=0, yMax=100 for %). */
    yMin?: number;
    yMax?: number;
    /** UniFi bi-directional mirrored mode: series 0 above 0, series 1+ below 0. */
    mirrored?: boolean;
    /** Show Grafana-style mode-switcher + stack/tooltip/export toolbar above the plot. */
    toolbar?: boolean;
    /** Streaming live indicator in toolbar. */
    live?: boolean;
    /** Allow exporting the current data as CSV from the toolbar. */
    exportable?: boolean;
    /** Cross-panel crosshair & zoom sync group (`false` to disable). */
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
    stacked = false,
    tooltipMode = 'all',
    points = 'auto',
    yMin,
    yMax,
    mirrored = false,
    toolbar = false,
    live = false,
    exportable = false,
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
  let stackOverride = $state<boolean | null>(null);
  let tipOverride = $state<TooltipMode | null>(null);

  const activeStyle = $derived<DrawStyle>(modeOverride ?? drawStyle ?? (smooth ? 'smooth' : 'line'));
  const isStacked = $derived(!mirrored && series.length > 1 && (stackOverride ?? stacked));
  const activeTooltip = $derived<TooltipMode>(tipOverride ?? tooltipMode);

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
  let zoomHistory = $state<[number, number][]>([]);

  const pointCount = $derived(Math.max(0, ...series.map((s) => s.data.length)));
  const hasData = $derived(series.some((s) => s.data.length > 0));
  const visLo = $derived(zoomRange ? Math.max(0, Math.floor(zoomRange[0])) : 0);
  const visHi = $derived(zoomRange ? Math.min(Math.max(0, pointCount - 1), Math.ceil(zoomRange[1])) : Math.max(0, pointCount - 1));
  const visCount = $derived(Math.max(0, visHi - visLo + 1));
  const isZoomed = $derived(
    zoomRange !== null && pointCount > 2 && (visLo > 0 || visHi < pointCount - 1)
  );
  const showPoints = $derived(
    activeStyle !== 'bars' && (points === 'always' || (points === 'auto' && visCount > 1 && visCount <= 24))
  );

  let resolvedPal = $state<ResolvedChartPalette>(readChartPalette(null));
  let uInst: uPlot | null = null;
  let axisW = $state(48);
  let lastStructureKey = '';
  let syncingExternal = false;
  let syncingZoom = false;

  function colorOf(s: AreaSeries, i: number): string {
    if (s.color) return resolveSeriesColor(chartRootEl, s.color, resolvedPal.series[i % 5]!);
    if (s.muted) return resolvedPal.dataMuted;
    return resolvedPal.series[i % 5]!;
  }

  function cssColorVar(s: AreaSeries, i: number): string {
    if (s.color) return toSeriesCssVar(s.color, `var(--series-${(i % 5) + 1})`);
    if (s.muted) return 'var(--data-muted)';
    return `var(--series-${(i % 5) + 1})`;
  }

  function buildAlignedData(): uPlot.AlignedData {
    const n = pointCount;
    const x = Array.from({ length: n }, (_, i) => i);
    if (!isStacked) {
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

    // Cumulative stack across visible non-muted series (muted stays unstacked comparison).
    const running = new Array<number>(n).fill(0);
    const ys = series.map((s) => {
      const arr = new Array<number | null>(n);
      const isHidden = hidden.has(s.name);
      for (let i = 0; i < n; i++) {
        const raw = s.data[i];
        const v = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
        if (s.muted) {
          arr[i] = v;
        } else if (isHidden) {
          arr[i] = running[i]!;
        } else if (v === null) {
          arr[i] = null;
        } else {
          running[i] = running[i]! + v;
          arr[i] = running[i]!;
        }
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
    const aligned = buildAlignedData();
    const yVals: number[] = [];
    for (let si = 1; si < aligned.length; si++) {
      const col = aligned[si];
      if (!col) continue;
      for (let i = 0; i < col.length; i++) {
        const v = col[i];
        if (typeof v === 'number' && Number.isFinite(v)) yVals.push(v);
      }
    }
    const allVals = [...yVals, ...thresholds.map((t) => t.value)];
    if (yMax !== undefined) allVals.push(yMax);
    const yAxisW = yAxisSize(allVals, unit === 'bytes' ? 'GiB' : unit, mirrored);
    axisW = yAxisW;
    const styleNow = activeStyle;
    const paths = pathBuilderFor(styleNow);
    const ptsVisible = showPoints;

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
            show: ptsVisible,
            size: 5,
            width: 1.5,
            stroke: () => resolvedPal.bg1,
            fill: () => getColor()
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
          fill: (_u, si) => {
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
              const up = Math.max(max, ...thresholds.map((t) => t.value * 1.05), 1);
              const down = Math.max(Math.abs(Math.min(min, 0)), up * 0.25);
              return [-down * 1.1, up * 1.08];
            }
            const lo = yMin !== undefined ? yMin : Math.min(0, min);
            const rawHi = Math.max(max, ...thresholds.map((t) => t.value * 1.05), 1);
            const hi = yMax !== undefined ? Math.max(yMax, max) : rawHi * 1.06;
            return [lo, hi];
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
              return formatUnit(av, unit, true);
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
            if (key !== 'x' || syncingZoom) return;
            const mn = u.scales.x?.min ?? 0;
            const mx = u.scales.x?.max ?? pointCount - 1;
            if (mn <= 0.5 && mx >= pointCount - 1.5) {
              zoomRange = null;
              publishZoom(syncGroup, uid, null);
            } else {
              const next: [number, number] = [mn, mx];
              if (zoomRange && (Math.abs(zoomRange[0] - mn) > 0.25 || Math.abs(zoomRange[1] - mx) > 0.25)) {
                zoomHistory = [...zoomHistory, zoomRange];
              }
              zoomRange = next;
              publishZoom(syncGroup, uid, next);
            }
          }
        ]
      }
    };

    mountEl.innerHTML = '';
    uInst = new uPlot(opts, aligned, mountEl);
    if (zoomRange && pointCount > 2) {
      syncingZoom = true;
      uInst.setScale('x', { min: zoomRange[0], max: zoomRange[1] });
      syncingZoom = false;
    }
    lastStructureKey = `${series.map((s) => `${s.name}:${Boolean(s.muted)}:${s.color ?? ''}`).join('|')}::${styleNow}::${isStacked}::${showPoints}::${mirrored}::${palette}::${height}::${fill}::${yMin ?? ''}::${yMax ?? ''}`;
  }

  function applyZoom(range: [number, number] | null, broadcast = true): void {
    zoomRange = range;
    if (uInst && pointCount > 0) {
      syncingZoom = true;
      try {
        if (range) uInst.setScale('x', { min: range[0], max: range[1] });
        else uInst.setScale('x', { min: 0, max: pointCount - 1 });
      } finally {
        syncingZoom = false;
      }
    }
    if (broadcast) publishZoom(syncGroup, uid, range);
  }

  function zoomOut(): void {
    if (zoomHistory.length === 0) {
      resetZoom();
      return;
    }
    const prev = zoomHistory[zoomHistory.length - 1]!;
    zoomHistory = zoomHistory.slice(0, -1);
    applyZoom(prev);
  }

  function resetZoom(): void {
    zoomHistory = [];
    applyZoom(null);
  }

  function exportCsv(): void {
    if (typeof window === 'undefined' || pointCount === 0) return;
    const header = ['index', 'label', ...series.map((s) => s.name)];
    const rows = [header.join(',')];
    for (let i = 0; i < pointCount; i++) {
      const cells = [
        String(i),
        JSON.stringify(labels[i] ?? `Sample ${i + 1}`),
        ...series.map((s) => (s.data[i] !== undefined ? String(s.data[i]) : ''))
      ];
      rows.push(cells.join(','));
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'metrics'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Lifecycle: create once or rebuild only on structural changes; live ticks use setData().
  $effect(() => {
    void series;
    void labels;
    void thresholds;
    void annotations;
    void activeStyle;
    void isStacked;
    void showPoints;
    void mirrored;
    void palette;
    void height;
    void fill;
    void yMin;
    void yMax;
    void loading;

    if (loading || !hasData || !mountEl) {
      if (uInst) {
        uInst.destroy();
        uInst = null;
        lastStructureKey = '';
      }
      return;
    }

    const structKey = `${series.map((s) => `${s.name}:${Boolean(s.muted)}:${s.color ?? ''}`).join('|')}::${activeStyle}::${isStacked}::${showPoints}::${mirrored}::${palette}::${height}::${fill}::${yMin ?? ''}::${yMax ?? ''}`;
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
      if (isStacked) {
        uInst.setData(buildAlignedData(), !isZoomed);
      }
      series.forEach((s, i) => uInst?.setSeries(i + 1, { show: !h.has(s.name) }));
      uInst.redraw();
    });
  });

  onMount(() => {
    // The canvas does not wait for web fonts, so the axis is drawn again once they are there.
    void document.fonts?.load(`400 11.5px ${resolvedPal.fontSans}`).then(() => uInst?.redraw(false, true));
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
    const stopZoom = subscribeZoom(syncGroup, (src, range) => {
      if (src === uid || !uInst) return;
      if (range === null) {
        zoomHistory = [];
        applyZoom(null, false);
      } else if (pointCount > 2) {
        const clamped: [number, number] = [
          Math.max(0, Math.min(pointCount - 2, range[0])),
          Math.min(pointCount - 1, Math.max(1, range[1]))
        ];
        applyZoom(clamped, false);
      }
    });
    return () => {
      stopTheme();
      stopSync();
      stopZoom();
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

  const shownHoverRows = $derived(
    activeTooltip === 'single' && activeName
      ? hoverRows.filter((r) => r.name === activeName)
      : hoverRows
  );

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

  /* ---------- Legend table / list / right (dynamically recomputed for zoomed window) ---------- */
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
  class={['u-chart', 'u-ts', 'is-live', legend === 'right' && 'is-legend-right', hoverIdx !== null && 'is-hovering', pinned && 'is-pinned', hoveredSeries && 'has-focus'].filter(Boolean).join(' ')}
  data-palette={palette}
  bind:clientWidth={measuredW}
>
  {#if loading}
    <ChartSkeleton kind={mirrored ? 'mirror' : 'line'} {height} series={Math.max(1, series.length)} legend={legend === 'table' ? 'table' : false} />
  {:else if !hasData}
    <div class="u-chart-empty" style:height="{height}px">
      <p><b>{emptyTitle}.</b> {emptyDescription}</p>
    </div>
  {:else}
    {#if toolbar}
      <div class="u-chart-bar">
        {#if live}
          <span class="u-chart-live"><i aria-hidden="true"></i>Live</span>
        {/if}
        {#if series.length > 1 && !mirrored}
          <div class="u-chart-modes" role="group" aria-label="Series options">
            <button
              type="button"
              class={['u-chart-mode', isStacked && 'is-on'].filter(Boolean).join(' ')}
              aria-pressed={isStacked}
              onclick={() => (stackOverride = !isStacked)}
            >
              Stack
            </button>
            <button
              type="button"
              class={['u-chart-mode', activeTooltip === 'single' && 'is-on'].filter(Boolean).join(' ')}
              aria-pressed={activeTooltip === 'single'}
              title="Toggle All vs Single series tooltip"
              onclick={() => (tipOverride = activeTooltip === 'all' ? 'single' : 'all')}
            >
              {activeTooltip === 'single' ? 'Single' : 'All'}
            </button>
          </div>
        {/if}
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
        {#if exportable}
          <button type="button" class="u-chart-toolbtn" title="Export CSV" aria-label="Export CSV" onclick={exportCsv}>
            <Icon name="download" size={13} />
          </button>
        {/if}
      </div>
    {/if}

    <div class="u-ts-main">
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
            <span class="u-chart-zoom-info">{labels[visLo] ?? ''} to {labels[visHi] ?? ''}</span>
            {#if zoomHistory.length > 0}
              <button type="button" class="u-chart-reset" onclick={zoomOut}>Zoom out</button>
            {/if}
            <button type="button" class="u-chart-reset" onclick={resetZoom}>Reset</button>
          </div>
        {/if}

        {#if yReadout && hoverIdx !== null && (hoverLocal || pinned)}
          <span class="u-yaxis-pill" style:top="{yReadout.top.toFixed(0)}px" style:width="{Math.max(0, axisW - 4)}px">
            {formatUnit(Math.abs(yReadout.value) >= 10 ? Math.round(yReadout.value) : Number(yReadout.value.toFixed(1)), unit, true)}
          </span>
        {/if}

        {#if hoverIdx !== null && (hoverLocal || pinned) && shownHoverRows.length > 0}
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
              {#each shownHoverRows as row (row.name)}
                <div class={['u-viz-tip-row', activeName === row.name && 'is-active']}>
                  <span class={['u-viz-key', row.muted && 'is-dashed']} style:--key={row.color}></span>
                  <span class="u-viz-tip-name">{#if row.dir}<Icon name={row.dir === 'arrow-down' ? 'arrow-down' : 'arrow-up'} size={12} class="u-dir-icon" />{/if}{row.name}</span>
                  <span class="u-viz-tip-val">{formatUnit(row.val, unit)}</span>
                </div>
              {/each}
            </div>
            {#each crossed as th}
              <div class="u-viz-tip-th is-{th.tone}">{th.label ?? th.tone} ≥ {formatUnit(th.value, unit)}</div>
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
                <td>{formatUnit(st.min, unit)}</td>
                <td>{formatUnit(st.mean, unit)}</td>
                <td>{formatUnit(st.p95, unit)}</td>
                <td>{formatUnit(st.max, unit)}</td>
                <td>{formatUnit(st.last, unit)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {:else if legend === 'list' || legend === 'right'}
        <ul class={['u-ts-list-legend', legend === 'right' && 'is-right'].filter(Boolean).join(' ')}>
          {#each legendRows as { s, i, st } (s.name)}
            <li>
              <button
                type="button"
                class={['u-ts-list-item', hidden.has(s.name) && 'is-off', hoveredSeries === s.name && 'is-focus'].filter(Boolean).join(' ')}
                onmouseenter={() => (hoveredSeries = hidden.has(s.name) ? null : s.name)}
                onmouseleave={() => (hoveredSeries = null)}
                onclick={(e) => toggleSeries(s.name, e)}
              >
                <span class={['u-viz-key', s.muted && 'is-dashed']} style:--key={cssColorVar(s, i)}></span>
                <span class="u-ts-list-name">{s.name}</span>
                <span class="u-ts-list-val">{formatUnit(st.last, unit)}</span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>
