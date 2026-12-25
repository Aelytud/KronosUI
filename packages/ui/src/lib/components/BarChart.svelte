<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import uPlot from 'uplot';
  import type { BarDatum, BarStack, ChartThreshold } from '../platform/types.js';
  import ChartSkeleton from './ChartSkeleton.svelte';
  import { formatUnit } from './chart-kit.js';
  import {
    alphaColor,
    calcSeriesStats,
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

  interface Props {
    data: BarDatum[];
    every?: number;
    unit?: string;
    height?: number;
    label: string;
    series?: string;
    color?: string;
    thresholds?: ChartThreshold[];
    /** Stack each bar from `data[i].parts` (Grafana logs volume by level). */
    stack?: BarStack[];
    legend?: boolean;
    /** Show the Min / Mean / p95 / Max / Last row under the chart. Default true. */
    stats?: boolean;
    /** Cross-panel crosshair sync group (`false` to disable). */
    syncGroup?: string | false;
    /** Grafana series color palette preset. */
    palette?: ChartPalettePreset;
    loading?: boolean;
    emptyTitle?: string;
    emptyDescription?: string;
  }

  let {
    data,
    every = 1,
    unit = '',
    height = 200,
    label,
    series = 'Value',
    color,
    thresholds = [],
    stack = [],
    stats: showStats = true, legend = true,
    syncGroup = 'kronos',
    palette = 'classic',
    loading = false,
    emptyTitle = 'No data recorded',
    emptyDescription = 'Buckets appear as requests are served.'
  }: Props = $props();

  const uid = $props.id();

  let chartRootEl = $state<HTMLDivElement | null>(null);
  let mountEl = $state<HTMLDivElement | null>(null);
  let measuredW = $state(0);
  let hoverIdx = $state<number | null>(null);
  /** The pointer is over this chart (not a cursor synced from a sibling). */
  let hoverLocal = $state(false);
  let pinned = $state(false);
  let plotHostEl = $state<HTMLDivElement | null>(null);
  let pointerY = $state(0);
  let tipW = $state(0);
  let tipH = $state(0);
  let zoomRange = $state<[number, number] | null>(null);
  let hiddenStacks = $state<Set<string>>(new Set());
  let resolvedPal = $state<ResolvedChartPalette>(readChartPalette(null));

  let uInst: uPlot | null = null;
  let axisW = $state(48);
  let lastStructureKey = '';
  let syncingExternal = false;
  let syncingZoom = false;

  const visLo = $derived(zoomRange ? Math.max(0, Math.floor(zoomRange[0])) : 0);
  const visHi = $derived(zoomRange ? Math.min(Math.max(0, data.length - 1), Math.ceil(zoomRange[1])) : Math.max(0, data.length - 1));
  const isZoomed = $derived(
    zoomRange !== null && data.length > 2 && (visLo > 0 || visHi < data.length - 1)
  );

  function baseColor(): string {
    return resolveSeriesColor(chartRootEl, color, resolvedPal.series[0]);
  }

  function cssKeyColor(): string {
    return toSeriesCssVar(color, 'var(--series-1)');
  }

  function toneOf(value: number): 'warning' | 'danger' | null {
    const hit = thresholds.slice().sort((a, b) => b.value - a.value).find((t) => value >= t.value);
    return hit?.tone ?? null;
  }

  const stacked = $derived(stack.length > 0);

  function stackColor(st: BarStack): string {
    const tok = st.color ?? (st.tone === 'muted' ? 'data-muted' : st.tone ?? 'series-1');
    return resolveSeriesColor(chartRootEl, tok, resolvedPal.series[0]);
  }

  function stackCss(st: BarStack): string {
    if (st.color) return toSeriesCssVar(st.color, 'var(--series-1)');
    return st.tone === 'muted' ? 'var(--data-muted)' : `var(--${st.tone ?? 'series-1'})`;
  }

  /** Cumulative sum of visible layers up to index k for bar i. */
  function cum(i: number, k: number): number {
    const parts = data[i]?.parts ?? [];
    let sum = 0;
    for (let j = 0; j <= k; j++) {
      const st = stack[j];
      if (st && hiddenStacks.has(st.name)) continue;
      sum += parts[j] ?? 0;
    }
    return sum;
  }

  function toggleStack(name: string): void {
    const next = new Set(hiddenStacks);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    if (next.size === stack.length) next.clear();
    hiddenStacks = next;
  }

  function buildAlignedData(): uPlot.AlignedData {
    const x = Array.from({ length: data.length }, (_, i) => i);
    if (!stacked) return [x, data.map((d) => d.value)];
    // Tallest (all layers) first, so each lower layer paints over it: a visual stack.
    const ys = stack.map((_, n) => {
      const k = stack.length - 1 - n;
      return data.map((_, i) => cum(i, k));
    });
    return [x, ...ys];
  }

  // Custom bar path builder that keeps Grafana bars crisp + colors bars exceeding thresholds
  function buildPlot(): void {
    if (!mountEl || data.length === 0) return;
    uInst?.destroy();
    uInst = null;

    resolvedPal = readChartPalette(chartRootEl);
    const width = Math.max(260, measuredW || mountEl.clientWidth || 640);
    const yAxisW = yAxisSize([...data.map((d) => d.value), ...thresholds.map((t) => t.value)], unit, false);
    axisW = yAxisW;
    const barPaths = uPlot.paths.bars?.({ size: [0.72, 26], radius: 0.08 });

    const opts: uPlot.Options = {
      width,
      height,
      legend: { show: false },
      padding: [10, 18, 0, 0],
      cursor: {
        drag: { x: true, y: false, setScale: true },
        points: { show: false }
      },
      scales: {
        x: {
          time: false,
          range: (_u, min, max) => [min - 0.5, max + 0.5]
        },
        y: {
          auto: true,
          range: (_u, min, max) => [Math.min(0, min), Math.max(max, ...thresholds.map((t) => t.value * 1.05), 1) * 1.08]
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
            stroke: () => alphaColor(resolvedPal.ink, 0.05),
            width: 1
          },
          ticks: { show: false },
          splits: (u) => {
            const min = Math.max(0, Math.ceil(u.scales.x?.min ?? 0));
            const max = Math.min(data.length - 1, Math.floor(u.scales.x?.max ?? data.length - 1));
            const span = Math.max(1, max - min);
            const targetCols = Math.max(3, Math.floor((width - yAxisW) / 90));
            const step = Math.max(every, Math.ceil(span / targetCols));
            const out: number[] = [];
            for (let i = min; i <= max; i += step) out.push(i);
            return out;
          },
          values: (_u, splits) => splits.map((v) => data[Math.round(v)]?.label ?? '')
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
          values: (_u, splits) => splits.map((v) => formatUnit(v, unit, true))
        }
      ],
      series: [
        { label: 'Bucket' },
        ...(stacked
          ? stack.map((_, n) => {
              const st = stack[stack.length - 1 - n]!;
              return {
                label: st.name,
                show: !hiddenStacks.has(st.name),
                paths: barPaths,
                stroke: () => stackColor(st),
                width: 1,
                // Opaque, so lower layers don't bleed through the ones painted under them.
                fill: () => stackColor(st),
                points: { show: false }
              } satisfies uPlot.Series;
            })
          : [
              {
                label: series,
                paths: barPaths,
                stroke: () => baseColor(),
                width: 1,
                fill: () => alphaColor(baseColor(), 0.72),
                points: { show: false }
              } satisfies uPlot.Series
            ])
      ],
      plugins: [
        overlaysPlugin({
          getPalette: () => resolvedPal,
          getThresholds: () => thresholds,
          getAnnotations: () => [],
          getUnit: () => unit,
          getHoverIdx: () => hoverIdx,
          getBarCount: () => data.length
        }),
        // Highlight threshold-crossing bars + hovered bar crisply in Canvas2D
        {
          hooks: {
            drawSeries: [
              (u, si) => {
                if (si !== 1 || thresholds.length === 0 || stacked) return;
                const ctx = u.ctx;
                const { left, top, width: bw, height: bh } = u.bbox;
                const xMin = u.scales.x?.min ?? -0.5;
                const xMax = u.scales.x?.max ?? data.length - 0.5;
                const span = Math.max(1, xMax - xMin);
                const slot = bw / span;
                const w = Math.max(2, Math.min(26, slot * 0.72));
                const baseY = u.valToPos(Math.max(0, u.scales.y?.min ?? 0), 'y', true);

                ctx.save();
                ctx.beginPath();
                ctx.rect(left, top, bw, bh);
                ctx.clip();

                for (let i = 0; i < data.length; i++) {
                  const val = data[i]!.value;
                  const tone = toneOf(val);
                  if (!tone && hoverIdx !== i) continue;
                  const c = tone ? (tone === 'danger' ? resolvedPal.danger : resolvedPal.warning) : baseColor();
                  const cx = u.valToPos(i, 'x', true);
                  const ty = u.valToPos(val, 'y', true);
                  const h = Math.max(1.5, baseY - ty);
                  ctx.fillStyle = alphaColor(c, hoverIdx === i ? 0.96 : 0.78);
                  ctx.fillRect(cx - w / 2, ty, w, h);
                  ctx.strokeStyle = c;
                  ctx.lineWidth = window.devicePixelRatio || 1;
                  ctx.strokeRect(cx - w / 2, ty, w, h);
                }
                ctx.restore();
              }
            ]
          }
        }
      ],
      hooks: {
        setCursor: [
          (u) => {
            if (pinned) return;
            const idx = u.cursor.idx;
            const valid = typeof idx === 'number' && idx >= 0 && idx < data.length ? idx : null;
            hoverIdx = valid;
            if (!syncingExternal) hoverLocal = valid !== null;
            if (typeof u.cursor.top === 'number' && u.cursor.top >= 0) pointerY = u.cursor.top;
            if (!syncingExternal) publishCursor(syncGroup, uid, valid);
          }
        ],
        setScale: [
          (u, key) => {
            if (key !== 'x' || syncingZoom) return;
            const mn = u.scales.x?.min ?? 0;
            const mx = u.scales.x?.max ?? data.length - 1;
            if (mn <= 0.5 && mx >= data.length - 1.5) {
              zoomRange = null;
              publishZoom(syncGroup, uid, null);
            } else {
              zoomRange = [mn, mx];
              publishZoom(syncGroup, uid, [mn, mx]);
            }
          }
        ]
      }
    };

    mountEl.innerHTML = '';
    uInst = new uPlot(opts, buildAlignedData(), mountEl);
    lastStructureKey = `${series}::${palette}::${height}::${color ?? ''}::${stack.map((st) => st.name).join('|')}`;
  }

  function resetZoom(broadcast = true): void {
    zoomRange = null;
    if (uInst && data.length > 0) {
      syncingZoom = true;
      try {
        uInst.setScale('x', { min: -0.5, max: data.length - 0.5 });
      } finally {
        syncingZoom = false;
      }
    }
    if (broadcast) publishZoom(syncGroup, uid, null);
  }

  $effect(() => {
    void data;
    void thresholds;
    void palette;
    void height;
    void color;
    void stack;
    void hiddenStacks;
    void loading;

    if (loading || data.length === 0 || !mountEl) {
      if (uInst) {
        uInst.destroy();
        uInst = null;
        lastStructureKey = '';
      }
      return;
    }

    const structKey = `${series}::${palette}::${height}::${color ?? ''}::${stack.map((st) => st.name).join('|')}`;
    untrack(() => {
      if (!uInst || structKey !== lastStructureKey) {
        buildPlot();
      } else {
        uInst.setData(buildAlignedData(), !isZoomed);
        if (stacked) {
          stack.forEach((st, n) => uInst?.setSeries(stack.length - n, { show: !hiddenStacks.has(st.name) }));
        }
      }
    });
  });

  $effect(() => {
    const w = measuredW;
    if (!uInst || w <= 0) return;
    untrack(() => {
      uInst?.setSize({ width: Math.max(260, w), height });
    });
  });

  onMount(() => {
    // The canvas does not wait for web fonts, so the axis is drawn again once they are there.
    void document.fonts?.load(`400 11.5px ${resolvedPal.fontSans}`).then(() => uInst?.redraw(false, true));
    const stopTheme = watchThemeChange(() => {
      resolvedPal = readChartPalette(chartRootEl);
      uInst?.redraw();
    });
    const stopSync = subscribeCursor(syncGroup, (src, idx) => {
      if (src === uid || !uInst || pinned) return;
      syncingExternal = true;
      hoverLocal = false;
      try {
        if (idx === null || idx < 0 || idx >= data.length) {
          uInst.setCursor({ left: -10, top: -10 }, false);
          hoverIdx = null;
        } else {
          const left = uInst.valToPos(idx, 'x');
          uInst.setCursor({ left, top: -1 }, false);
          hoverIdx = idx;
        }
      } finally {
        syncingExternal = false;
      }
    });
    const stopZoom = subscribeZoom(syncGroup, (src, range) => {
      if (src === uid || !uInst) return;
      if (range === null) {
        resetZoom(false);
      } else if (data.length > 2) {
        const clamped: [number, number] = [
          Math.max(-0.5, Math.min(data.length - 1.5, range[0])),
          Math.min(data.length - 0.5, Math.max(0.5, range[1]))
        ];
        zoomRange = clamped;
        syncingZoom = true;
        try {
          uInst.setScale('x', { min: clamped[0], max: clamped[1] });
        } finally {
          syncingZoom = false;
        }
      }
    });
    return () => {
      stopTheme();
      stopSync();
      stopZoom();
    };
  });

  /* ---------- Click-to-pin, Esc to release or leave the zoom ---------- */
  function onPlotClick(): void {
    if (pinned) pinned = false;
    else if (hoverIdx !== null && hoverLocal) pinned = true;
  }
  function onWindowDown(event: PointerEvent): void {
    if (pinned && plotHostEl && !plotHostEl.contains(event.target as Node)) {
      pinned = false;
      hoverIdx = null;
      hoverLocal = false;
    }
  }
  function onWindowKey(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    if (pinned) {
      pinned = false;
      hoverIdx = null;
      hoverLocal = false;
    } else if (isZoomed) {
      resetZoom();
    }
  }

  onDestroy(() => {
    uInst?.destroy();
    uInst = null;
  });

  const hovered = $derived(hoverIdx !== null ? data[hoverIdx] : undefined);
  const hoveredTone = $derived(hovered ? toneOf(hovered.value) : null);

  const tipPos = $derived.by(() => {
    if (hoverIdx === null || !hovered || !uInst) return { x: 0, y: 0 };
    const bboxLeftCss = uInst.bbox.left / (window.devicePixelRatio || 1);
    const bboxTopCss = uInst.bbox.top / (window.devicePixelRatio || 1);
    const hx = bboxLeftCss + uInst.valToPos(hoverIdx, 'x');
    const w = measuredW || 640;
    const right = hx + 16 + tipW <= w;
    const x = right ? hx + 16 : hx - 16 - tipW;
    const y = Math.max(4, Math.min(height - tipH, bboxTopCss + pointerY - tipH / 2));
    return { x: Math.max(4, x), y };
  });

  const stats = $derived.by(() =>
    calcSeriesStats(
      data.map((d) => d.value),
      visLo,
      visHi
    )
  );
</script>

<svelte:window onpointerdown={onWindowDown} onkeydown={onWindowKey} />

<div
  bind:this={chartRootEl}
  class={['u-chart', 'u-bars', 'is-live', hoverIdx !== null && 'has-focus', pinned && 'is-pinned'].filter(Boolean).join(' ')}
  data-palette={palette}
  bind:clientWidth={measuredW}
>
  {#if loading}
    <ChartSkeleton kind="bars" {height} series={stack?.length ?? 1} legend={legend ? 'line' : false} />
  {:else if data.length === 0}
    <div class="u-chart-empty" style:height="{height}px">
      <p><b>{emptyTitle}.</b> {emptyDescription}</p>
    </div>
  {:else}
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div
      class="u-ts-plot"
      bind:this={plotHostEl}
      onpointerleave={() => {
        hoverLocal = false;
        if (pinned) return;
        hoverIdx = null;
        publishCursor(syncGroup, uid, null);
      }}
      onclick={onPlotClick}
      ondblclick={() => {
        pinned = false;
        resetZoom();
      }}
    >
      <div class="u-uplot-host" bind:this={mountEl} role="img" aria-label={label}></div>

      {#if isZoomed}
        <div class="u-chart-zoom" style:left="{axisW + 8}px">
          <span class="u-chart-zoom-info">{data[visLo]?.label ?? ''} to {data[visHi]?.label ?? ''}</span>
          <button type="button" class="u-chart-reset" onclick={() => resetZoom()}>Reset zoom</button>
        </div>
      {/if}

      {#if hoverIdx !== null && hovered && (hoverLocal || pinned)}
        <div
          class={['u-viz-tip', pinned && 'is-pinned']}
          bind:offsetWidth={tipW}
          bind:offsetHeight={tipH}
          style:transform="translate3d({tipPos.x.toFixed(0)}px, {tipPos.y.toFixed(0)}px, 0)"
          role="tooltip"
        >
          <div class="u-viz-tip-head">{hovered.tip ?? hovered.label ?? `Bucket ${hoverIdx + 1}`}</div>
          <div class="u-viz-tip-body">
            {#if stacked}
              {#each stack.map((st, k) => ({ st, k })).reverse() as { st, k } (st.name)}
                {#if !hiddenStacks.has(st.name)}
                  <div class="u-viz-tip-row">
                    <span class="u-viz-key" style:--key={stackCss(st)}></span>
                    <span class="u-viz-tip-name">{st.name}</span>
                    <span class="u-viz-tip-val">{formatUnit(hovered.parts?.[k] ?? 0, unit)}</span>
                  </div>
                {/if}
              {/each}
              <div class="u-viz-tip-row is-total">
                <span class="u-viz-key is-blank"></span>
                <span class="u-viz-tip-name">Total</span>
                <span class="u-viz-tip-val">{formatUnit(hovered.value, unit)}</span>
              </div>
            {:else}
              <div class="u-viz-tip-row is-active">
                <span class="u-viz-key" style:--key={hoveredTone ? `var(--${hoveredTone})` : cssKeyColor()}></span>
                <span class="u-viz-tip-name">{series}</span>
                <span class="u-viz-tip-val">{formatUnit(hovered.value, unit)}</span>
              </div>
            {/if}
          </div>
          {#if pinned}
            <div class="u-viz-tip-foot">Pinned · click or Esc to release</div>
          {/if}
        </div>
      {/if}
    </div>

    {#if legend}
      <div class="u-bars-legend">
        {#if stacked}
          <span class="u-bars-name">
            {#each stack as st (st.name)}
              <button
                type="button"
                class={['u-bars-layer', 'is-btn', hiddenStacks.has(st.name) && 'is-off'].filter(Boolean).join(' ')}
                onclick={() => toggleStack(st.name)}
              >
                <span class="u-viz-key" style:--key={stackCss(st)}></span>{st.name}
              </button>
            {/each}
          </span>
        {:else}
          <span class="u-bars-name">
            <span class="u-viz-key" style:--key={cssKeyColor()}></span>
            <span>{series}</span>
          </span>
        {/if}
        {#if showStats}
        <span class="u-bars-stat"><span>Min</span>{formatUnit(stats.min, unit)}</span>
        <span class="u-bars-stat"><span>Mean</span>{formatUnit(stats.mean, unit)}</span>
        <span class="u-bars-stat"><span>p95</span>{formatUnit(stats.p95, unit)}</span>
        <span class="u-bars-stat"><span>Max</span>{formatUnit(stats.max, unit)}</span>
        <span class="u-bars-stat"><span>Last</span>{formatUnit(stats.last, unit)}</span>
        {/if}
      </div>
    {/if}
  {/if}
</div>
