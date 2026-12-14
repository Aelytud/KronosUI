/**
 * Shared maths and motion for the chart components (AreaChart, BarChart, Sparkline).
 * Not exported from the kit: an implementation detail of those components.
 */
import { reducedMotion } from '../platform/motion.js';

/** A "nice" step (1, 2, 2.5, 5 × 10ⁿ) close to `raw`. */
export function niceStep(raw: number): number {
  const exp = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-6))));
  const f = raw / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * exp;
}

export interface Scale {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

/**
 * Y scale with a soft minimum of 0 (Grafana's default for rates and percentages):
 * the axis starts at 0 unless data goes below it, and ends on the first nice tick
 * above the data. Tick count follows the plot height, about one per `space` px.
 */
export function niceScale(values: number[], plotH: number, space = 40): Scale {
  const finite = values.filter((v) => Number.isFinite(v));
  const rawMax = finite.length ? Math.max(...finite) : 1;
  const rawMin = finite.length ? Math.min(0, ...finite) : 0;
  const count = Math.max(2, Math.min(6, Math.floor(plotH / space)));
  const step = niceStep(Math.max(rawMax - rawMin, 1e-6) / count);
  const min = Math.floor(rawMin / step) * step;
  let max = Math.ceil(rawMax / step) * step;
  if (max <= min) max = min + step;
  const ticks: number[] = [];
  for (let v = min; v <= max + step * 1e-3; v += step) ticks.push(Number(v.toFixed(6)));
  return { min, max, step, ticks };
}

/** 1234 → 1.2k, 2_500_000 → 2.5M. */
export function compact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (a >= 10_000) return `${+(n / 1000).toFixed(0)}k`;
  if (a >= 1000) return `${+(n / 1000).toFixed(1)}k`;
  return String(+n.toFixed(2));
}

/** Value as shown in tooltips and legends: integers stay, others get one decimal. */
export function fmtValue(n: number | undefined, unit = ''): string {
  if (n === undefined || !Number.isFinite(n)) return 'n/a';
  const s = Number.isInteger(n) ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  return unit ? `${s} ${unit}` : s;
}

/**
 * Grafana-style auto-scaling unit formatter.
 * Supports: 'bytes' | 'B' | 'B/s' | 'W' | 'ms' | 'm' (CPU millicores), or plain unit suffix.
 */
export function formatUnit(n: number | undefined, unit = '', compactMode = false): string {
  if (n === undefined || !Number.isFinite(n)) return 'n/a';
  const abs = Math.abs(n);
  const dec = (v: number) =>
    Number.isInteger(v)
      ? v.toLocaleString('en-US')
      : v.toLocaleString('en-US', { maximumFractionDigits: abs >= 100 ? 1 : 2, minimumFractionDigits: 0 });

  if (unit === 'bytes' || unit === 'B') {
    if (abs === 0) return '0 B';
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
    let v = n;
    let i = 0;
    while (Math.abs(v) >= 1024 && i < units.length - 1) {
      v /= 1024;
      i++;
    }
    return `${dec(v)} ${units[i]}`;
  }
  if (unit === 'B/s') {
    if (abs === 0) return '0 B/s';
    const units = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
    let v = n;
    let i = 0;
    while (Math.abs(v) >= 1000 && i < units.length - 1) {
      v /= 1000;
      i++;
    }
    return `${dec(v)} ${units[i]}`;
  }
  if (unit === 'W') {
    if (abs >= 1_000_000) return `${dec(n / 1_000_000)} MW`;
    if (abs >= 1000) return `${dec(n / 1000)} kW`;
    return `${dec(n)} W`;
  }
  if (unit === 'ms') {
    if (abs >= 1000) return `${dec(n / 1000)} s`;
    return `${dec(n)} ms`;
  }
  if (unit === 'm') {
    if (abs >= 1000) return `${dec(n / 1000)} cores`;
    return `${Math.round(n)} m`;
  }
  if (compactMode) {
    return `${compact(n)}${unit ? ` ${unit}` : ''}`;
  }
  return fmtValue(n, unit);
}

type Pt = [number, number];

/**
 * Monotone cubic interpolation (Fritsch–Carlson, as d3.curveMonotoneX):
 * smooth like UniFi's charts, but never overshoots a sample, so peaks stay honest.
 * Always emits one M and (n-1) C commands, so paths of equal length morph cleanly.
 */
export function smoothPath(pts: Pt[]): string {
  const n = pts.length;
  if (n === 0) return '';
  const f = (v: number) => v.toFixed(1);
  if (n === 1) return `M${f(pts[0]![0])},${f(pts[0]![1])}`;
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const h = pts[i + 1]![0] - pts[i]![0];
    dx.push(h);
    m.push(h === 0 ? 0 : (pts[i + 1]![1] - pts[i]![1]) / h);
  }
  const t: number[] = new Array(n);
  t[0] = m[0]!;
  t[n - 1] = m[n - 2]!;
  for (let i = 1; i < n - 1; i++) {
    const a = m[i - 1]!;
    const b = m[i]!;
    if (a * b <= 0) t[i] = 0;
    else {
      const h0 = dx[i - 1]!;
      const h1 = dx[i]!;
      // Weighted harmonic mean keeps the curve monotone between samples.
      t[i] = (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
    }
  }
  let d = `M${f(pts[0]![0])},${f(pts[0]![1])}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[i + 1]!;
    const h = (x1 - x0) / 3;
    d += ` C${f(x0 + h)},${f(y0 + t[i]! * h)} ${f(x1 - h)},${f(y1 - t[i + 1]! * h)} ${f(x1)},${f(y1)}`;
  }
  return d;
}

/** Straight segments, same command count rule as smoothPath (M + n-1 L). */
export function linearPath(pts: Pt[]): string {
  return pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

/** A bar with rounded top corners (UniFi), square at the baseline. */
export function barPath(x: number, y: number, w: number, h: number, r = 3): string {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  const b = y + h;
  const f = (v: number) => v.toFixed(2);
  return `M${f(x)},${f(b)} V${f(y + rr)} Q${f(x)},${f(y)} ${f(x + rr)},${f(y)} H${f(x + w - rr)} Q${f(x + w)},${f(y)} ${f(x + w)},${f(y + rr)} V${f(b)} Z`;
}

/**
 * How many samples a live window moved left: new[i] === old[i + k] for the settled
 * part (the newest sample may still be filling). 0 when it is not a plain shift.
 */
export function detectShift(prev: number[][], next: number[][]): number {
  if (prev.length === 0 || prev.length !== next.length) return 0;
  const n = next[0]?.length ?? 0;
  if (n < 6 || prev.some((p, i) => p.length !== next[i]!.length)) return 0;
  const maxK = Math.min(4, Math.floor(n / 4));
  outer: for (let k = 1; k <= maxK; k++) {
    for (let s = 0; s < next.length; s++) {
      const a = prev[s]!;
      const b = next[s]!;
      for (let i = 0; i < n - k - 1; i++) if (a[i + k] !== b[i]) continue outer;
    }
    return k;
  }
  return 0;
}

/** Slides a layer in from the right by `px`, the way a live window advances. */
export function slide(el: Element | null | undefined, px: number, duration = 420): void {
  if (!el || px === 0 || reducedMotion() || typeof (el as HTMLElement).animate !== 'function') return;
  (el as HTMLElement).animate([{ transform: `translateX(${px}px)` }, { transform: 'translateX(0)' }], {
    duration,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
  });
}
