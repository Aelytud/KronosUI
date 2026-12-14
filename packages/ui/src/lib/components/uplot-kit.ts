/**
 * Shared uPlot helpers, theme/palette resolver, cross-panel sync, and Canvas2D
 * plugins for AreaChart and BarChart. Internal implementation detail of the kit.
 */
import type uPlot from 'uplot';
import type { ChartAnnotation, ChartThreshold } from '../platform/types.js';
import { compact } from './chart-kit.js';

export type ChartPalettePreset = 'classic' | 'cool' | 'warm';

export interface ResolvedChartPalette {
  series: [string, string, string, string, string];
  dataMuted: string;
  bg0: string;
  bg1: string;
  bg2: string;
  ink: string;
  inkMuted: string;
  inkSubtle: string;
  line: string;
  lineStrong: string;
  inverse: string;
  warning: string;
  danger: string;
  fontSans: string;
  fontMono: string;
}

export interface SeriesStats {
  min: number | undefined;
  mean: number | undefined;
  p95: number | undefined;
  max: number | undefined;
  last: number | undefined;
  total: number | undefined;
}

/* ---------- Cross-panel cursor & zoom synchronization ---------- */

type CursorListener = (sourceId: string, idx: number | null) => void;
const syncListeners = new Map<string, Set<CursorListener>>();

export function subscribeCursor(
  group: string | false | undefined,
  listener: CursorListener
): () => void {
  if (!group) return () => {};
  let set = syncListeners.get(group);
  if (!set) {
    set = new Set();
    syncListeners.set(group, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) syncListeners.delete(group);
  };
}

export function publishCursor(
  group: string | false | undefined,
  sourceId: string,
  idx: number | null
): void {
  if (!group) return;
  const set = syncListeners.get(group);
  if (!set) return;
  for (const fn of set) fn(sourceId, idx);
}

type ZoomListener = (sourceId: string, range: [number, number] | null) => void;
const zoomListeners = new Map<string, Set<ZoomListener>>();

export function subscribeZoom(
  group: string | false | undefined,
  listener: ZoomListener
): () => void {
  if (!group) return () => {};
  let set = zoomListeners.get(group);
  if (!set) {
    set = new Set();
    zoomListeners.set(group, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) zoomListeners.delete(group);
  };
}

export function publishZoom(
  group: string | false | undefined,
  sourceId: string,
  range: [number, number] | null
): void {
  if (!group) return;
  const set = zoomListeners.get(group);
  if (!set) return;
  for (const fn of set) fn(sourceId, range);
}

const SEMANTIC_TOKENS = new Set([
  'success', 'warning', 'danger', 'info',
  'emerald', 'sky', 'violet', 'amber', 'rose', 'teal', 'orange', 'indigo',
  'accent', 'inverse', 'data-1', 'data-muted',
  'series-1', 'series-2', 'series-3', 'series-4', 'series-5'
]);

export function isSemanticToken(color?: string): boolean {
  return Boolean(color && SEMANTIC_TOKENS.has(color));
}

export function resolveSeriesColor(
  el: HTMLElement | null,
  color: string | undefined,
  fallback: string
): string {
  if (!color) return fallback;
  if (isSemanticToken(color)) {
    if (!el || typeof window === 'undefined') return fallback;
    const v = getComputedStyle(el).getPropertyValue(`--${color}`).trim();
    return v || fallback;
  }
  if (color.startsWith('var(--') && color.endsWith(')')) {
    if (!el || typeof window === 'undefined') return fallback;
    const v = getComputedStyle(el).getPropertyValue(color.slice(4, -1)).trim();
    return v || fallback;
  }
  return color;
}

export function toSeriesCssVar(color: string | undefined, fallbackVar: string): string {
  if (!color) return fallbackVar;
  if (isSemanticToken(color)) return `var(--${color})`;
  return color;
}

/* ---------- Theme & CSS token resolution ---------- */

export function readChartPalette(el: HTMLElement | null): ResolvedChartPalette {
  if (typeof window === 'undefined' || !el) {
    return {
      series: ['#73bf69', '#5794f2', '#fade2a', '#b877d9', '#ff9830'],
      dataMuted: '#525252',
      bg0: '#030303',
      bg1: '#0f0f0f',
      bg2: '#181818',
      ink: '#f5f5f5',
      inkMuted: '#a1a1a1',
      inkSubtle: '#7a7a7a',
      line: '#262626',
      lineStrong: '#333333',
      inverse: '#4a8dff',
      warning: '#ff8904',
      danger: '#ff6467',
      fontSans: 'Inter, system-ui, sans-serif',
      fontMono: '"IBM Plex Mono", monospace'
    };
  }
  const cs = getComputedStyle(el);
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  return {
    series: [
      v('--series-1', '#73bf69'),
      v('--series-2', '#5794f2'),
      v('--series-3', '#fade2a'),
      v('--series-4', '#b877d9'),
      v('--series-5', '#ff9830')
    ],
    dataMuted: v('--data-muted', '#525252'),
    bg0: v('--bg-000', '#030303'),
    bg1: v('--bg-100', '#0f0f0f'),
    bg2: v('--bg-200', '#181818'),
    ink: v('--ink', '#f5f5f5'),
    inkMuted: v('--ink-muted', '#a1a1a1'),
    inkSubtle: v('--ink-subtle', '#7a7a7a'),
    line: v('--line', '#262626'),
    lineStrong: v('--line-strong', '#333333'),
    inverse: v('--inverse', '#4a8dff'),
    warning: v('--warning', '#ff8904'),
    danger: v('--danger', '#ff6467'),
    fontSans: v('--font-sans', 'Inter, system-ui, sans-serif'),
    fontMono: v('--font-mono', '"IBM Plex Mono", monospace')
  };
}

export function watchThemeChange(onChange: () => void): () => void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
  const obs = new MutationObserver(() => onChange());
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => obs.disconnect();
}

/* ---------- Canvas2D color & gradient helpers ---------- */

let probeCtx: CanvasRenderingContext2D | null = null;
const rgbCache = new Map<string, [number, number, number]>();

function toRgb(cssColor: string): [number, number, number] {
  const cached = rgbCache.get(cssColor);
  if (cached) return cached;
  if (typeof document === 'undefined') return [120, 140, 200];
  if (!probeCtx) {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    probeCtx = c.getContext('2d', { willReadFrequently: true });
  }
  if (!probeCtx) return [120, 140, 200];
  probeCtx.clearRect(0, 0, 1, 1);
  probeCtx.fillStyle = '#000000';
  probeCtx.fillStyle = cssColor;
  probeCtx.fillRect(0, 0, 1, 1);
  const d = probeCtx.getImageData(0, 0, 1, 1).data;
  const rgb: [number, number, number] = [d[0] ?? 120, d[1] ?? 140, d[2] ?? 200];
  rgbCache.set(cssColor, rgb);
  return rgb;
}

export function alphaColor(cssColor: string, alpha: number): string {
  const [r, g, b] = toRgb(cssColor);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Grafana gradientMode "opacity" fill for Canvas2D.
 * When `mirroredNeg` is true, fades from 0-line downward to the bottom of the negative trough.
 */
export function makeAreaFill(
  getColor: () => string,
  topAlpha: number,
  bottomAlpha = 0.01,
  mirroredNeg = false
): uPlot.Series.Fill {
  return (u) => {
    const { top, height } = u.bbox;
    if (height <= 0) return 'transparent';
    const color = getColor();
    const zeroY = u.valToPos(0, 'y', true);
    const grad = mirroredNeg
      ? u.ctx.createLinearGradient(0, Math.min(top + height, Math.max(top, zeroY)), 0, top + height)
      : u.ctx.createLinearGradient(0, top, 0, Math.min(top + height, Math.max(top + 1, zeroY)));
    if (mirroredNeg) {
      grad.addColorStop(0, alphaColor(color, bottomAlpha));
      grad.addColorStop(1, alphaColor(color, topAlpha));
    } else {
      grad.addColorStop(0, alphaColor(color, topAlpha));
      grad.addColorStop(1, alphaColor(color, bottomAlpha));
    }
    return grad;
  };
}

/* ---------- Statistical calculations over active window ---------- */

export function calcSeriesStats(
  data: readonly (number | null | undefined)[],
  loIdx = 0,
  hiIdx = data.length - 1
): SeriesStats {
  if (data.length === 0) {
    return { min: undefined, mean: undefined, p95: undefined, max: undefined, last: undefined, total: undefined };
  }
  const lo = Math.max(0, Math.floor(loIdx));
  const hi = Math.min(data.length - 1, Math.ceil(hiIdx));
  const vals: number[] = [];
  let last: number | undefined;
  for (let i = lo; i <= hi; i++) {
    const v = data[i];
    if (typeof v === 'number' && Number.isFinite(v)) {
      vals.push(v);
      last = v;
    }
  }
  if (vals.length === 0) {
    return { min: undefined, mean: undefined, p95: undefined, max: undefined, last: undefined, total: undefined };
  }
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (const v of vals) {
    sum += v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const sorted = vals.slice().sort((a, b) => a - b);
  const p95Idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * 0.95) - 1));
  return {
    min,
    mean: sum / vals.length,
    p95: sorted[p95Idx],
    max,
    last,
    total: sum
  };
}

/* ---------- uPlot plugins: thresholds, annotations, mirrored zero-line, bar hover ---------- */

export function overlaysPlugin(opts: {
  getPalette: () => ResolvedChartPalette;
  getThresholds: () => ChartThreshold[];
  getAnnotations: () => ChartAnnotation[];
  getUnit: () => string;
  getMirrored?: () => boolean;
  getHoverIdx?: () => number | null;
  getBarCount?: () => number;
}): uPlot.Plugin {
  return {
    hooks: {
      draw: [
        (u) => {
          const ctx = u.ctx;
          const pal = opts.getPalette();
          const { left, top, width, height } = u.bbox;
          const right = left + width;
          const bottom = top + height;
          const dpr = uPlotDpr();
          const mirrored = opts.getMirrored?.() ?? false;
          const thresholds = opts.getThresholds();
          const annotations = opts.getAnnotations();
          const unit = opts.getUnit();

          ctx.save();
          ctx.beginPath();
          ctx.rect(left, top, width, height);
          ctx.clip();

          // Optional bar hover column highlight
          const hoverIdx = opts.getHoverIdx?.() ?? null;
          const barCount = opts.getBarCount?.() ?? 0;
          if (hoverIdx !== null && barCount > 0) {
            const xMin = u.scales.x?.min ?? 0;
            const xMax = u.scales.x?.max ?? barCount - 1;
            const span = Math.max(1, xMax - xMin + 1);
            const colW = width / span;
            const cx = u.valToPos(hoverIdx, 'x', true);
            ctx.fillStyle = alphaColor(pal.ink, 0.05);
            ctx.fillRect(cx - colW / 2, top, colW, height);
          }

          // Bold zero line in UniFi mirrored mode
          if (mirrored) {
            const zy = Math.round(u.valToPos(0, 'y', true)) + 0.5;
            if (zy >= top && zy <= bottom) {
              ctx.strokeStyle = alphaColor(pal.ink, 0.24);
              ctx.lineWidth = 1 * dpr;
              ctx.beginPath();
              ctx.moveTo(left, zy);
              ctx.lineTo(right, zy);
              ctx.stroke();
            }
          }

          // Threshold bands + dashed lines + right-aligned pills
          const pills: [number, number, number, number][] = [];
          for (const th of thresholds) {
            const ty = u.valToPos(th.value, 'y', true);
            const c = th.tone === 'danger' ? pal.danger : pal.warning;
            if (ty > top && ty <= bottom) {
              ctx.fillStyle = alphaColor(c, th.tone === 'danger' ? 0.07 : 0.05);
              ctx.fillRect(left, top, width, Math.max(0, ty - top));
            }
            if (ty >= top && ty <= bottom) {
              const ly = Math.round(ty) + 0.5;
              ctx.save();
              ctx.strokeStyle = alphaColor(c, 0.85);
              ctx.lineWidth = 1 * dpr;
              ctx.setLineDash([4 * dpr, 4 * dpr]);
              ctx.beginPath();
              ctx.moveTo(left, ly);
              ctx.lineTo(right, ly);
              ctx.stroke();
              ctx.restore();

              if (th.label) {
                const txt = unit ? `${th.label} (${compact(th.value)} ${unit})` : th.label;
                ctx.font = `500 ${11 * dpr}px ${pal.fontSans}`;
                const tw = ctx.measureText(txt).width;
                const px = 6 * dpr;
                const bh = 16 * dpr;
                const bx = right - tw - px * 2 - 6 * dpr;
                const by = Math.max(top + 2 * dpr, ly - bh - 4 * dpr);
                pills.push([bx, by, tw + px * 2, bh]);
                ctx.fillStyle = alphaColor(pal.bg1, 0.9);
                roundRect(ctx, bx, by, tw + px * 2, bh, 4 * dpr);
                ctx.fill();
                ctx.strokeStyle = alphaColor(c, 0.4);
                ctx.lineWidth = 1 * dpr;
                ctx.stroke();
                ctx.fillStyle = c;
                ctx.textBaseline = 'middle';
                ctx.textAlign = 'left';
                ctx.fillText(txt, bx + px, by + bh / 2);
              }
            }
          }

          // Event annotations: vertical dotted line + baseline triangle + pill at the top
          // (below any threshold pill it would collide with)
          for (const ann of annotations) {
            const ax = Math.round(u.valToPos(ann.at, 'x', true)) + 0.5;
            if (ax < left || ax > right) continue;
            ctx.save();
            ctx.strokeStyle = alphaColor(pal.inkSubtle, 0.7);
            ctx.lineWidth = 1 * dpr;
            ctx.setLineDash([2 * dpr, 3 * dpr]);
            ctx.beginPath();
            ctx.moveTo(ax, top);
            ctx.lineTo(ax, bottom);
            ctx.stroke();
            ctx.restore();

            // Bottom marker triangle
            ctx.fillStyle = pal.inkMuted;
            ctx.beginPath();
            ctx.moveTo(ax - 4 * dpr, bottom);
            ctx.lineTo(ax + 4 * dpr, bottom);
            ctx.lineTo(ax, bottom - 5 * dpr);
            ctx.closePath();
            ctx.fill();

            if (ann.label) {
              ctx.font = `500 ${11 * dpr}px ${pal.fontSans}`;
              const tw = ctx.measureText(ann.label).width;
              const px = 6 * dpr;
              const bh = 16 * dpr;
              const bx = Math.min(right - tw - px * 2 - 4 * dpr, ax + 6 * dpr);
              const bw = tw + px * 2;
              let by = top + 4 * dpr;
              for (const [qx, qy, qw, qh] of pills) {
                if (bx < qx + qw && bx + bw > qx && by < qy + qh && by + bh > qy) by = qy + qh + 4 * dpr;
              }
              ctx.fillStyle = alphaColor(pal.bg1, 0.92);
              roundRect(ctx, bx, by, tw + px * 2, bh, 4 * dpr);
              ctx.fill();
              ctx.strokeStyle = alphaColor(pal.lineStrong, 0.95);
              ctx.lineWidth = 1 * dpr;
              ctx.stroke();
              ctx.fillStyle = pal.inkMuted;
              ctx.textBaseline = 'middle';
              ctx.textAlign = 'left';
              ctx.fillText(ann.label, bx + px, by + bh / 2);
            }
          }

          ctx.restore();
        }
      ]
    }
  };
}

function uPlotDpr(): number {
  return typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function yAxisSize(values: number[], unit: string, mirrored: boolean): number {
  if (values.length === 0) return 46;
  let maxVal = 0;
  for (const v of values) {
    const av = Math.abs(v);
    if (Number.isFinite(av) && av > maxVal) maxVal = av;
  }
  // Small ranges get decimal ticks ("0.8 kWh"), so measure at least three characters of figure.
  const fig = compact(maxVal);
  const figure = maxVal < 10 && fig.length < 3 ? '0.8' : fig;
  const sample = `${mirrored ? '-' : ''}${figure}${unit ? ` ${unit}` : ''}`;
  return Math.max(46, Math.min(92, Math.ceil(sample.length * 6.8) + 14));
}
