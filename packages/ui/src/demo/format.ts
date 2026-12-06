// Formatting for real values: relative times, rates, sizes. Units always
// follow a non-breaking space (see ../../docs/ui/guidelines.md, Typography).
import type { TimeRange } from './types.js';

const NB = ' ';

export function ago(isoTime: string | number | null | undefined, now = Date.now()): string {
  if (isoTime === null || isoTime === undefined) return '–';
  const t = typeof isoTime === 'number' ? isoTime : Date.parse(isoTime);
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 5) return 'just now';
  if (s < 60) return `${s}${NB}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}${NB}min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}${NB}h ago`;
  return `${Math.round(h / 24)}${NB}d ago`;
}

/** Duration since a timestamp, without "ago": uptime style. */
export function since(isoTime: string | null | undefined, now = Date.now()): string {
  if (!isoTime) return '–';
  const s = Math.max(0, Math.round((now - Date.parse(isoTime)) / 1000));
  if (s < 60) return `${s}${NB}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}${NB}min`;
  const h = Math.floor(m / 60);
  if (h < 48) return m % 60 ? `${h}${NB}h ${m % 60}${NB}min` : `${h}${NB}h`;
  return h % 24 ? `${Math.floor(h / 24)}${NB}d ${h % 24}${NB}h` : `${Math.floor(h / 24)}${NB}d`;
}

export function clock(isoTime: string | number, seconds = false): string {
  const d = new Date(isoTime);
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: seconds ? '2-digit' : undefined
  });
}

export function dateTime(isoTime: string | number): string {
  const d = new Date(isoTime);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/** Axis label for a bucket timestamp in a given range. */
export function bucketLabel(isoTime: string, range: TimeRange): string {
  const d = new Date(isoTime);
  if (range === '7d' || range === '30d') {
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  }
  return clock(isoTime, range === '15m');
}

export function rate(mbps: number): string {
  if (mbps >= 1000) return `${(mbps / 1000).toFixed(2)}${NB}Gbps`;
  if (mbps >= 10) return `${Math.round(mbps)}${NB}Mbps`;
  if (mbps >= 1) return `${mbps.toFixed(1)}${NB}Mbps`;
  if (mbps > 0) return `${Math.round(mbps * 1000)}${NB}kbps`;
  return `0${NB}bps`;
}

export function gb(v: number): string {
  if (v >= 1000) return `${(v / 1000).toFixed(2)}${NB}TB`;
  if (v >= 10) return `${Math.round(v)}${NB}GB`;
  if (v >= 1) return `${v.toFixed(1)}${NB}GB`;
  return `${Math.round(v * 1024)}${NB}MB`;
}

export function count(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}${NB}M`;
  if (n >= 10_000) return `${(n / 1000).toFixed(1)}${NB}k`;
  return n.toLocaleString('en-GB');
}

export function pct(part: number, whole: number, digits = 0): string {
  if (!whole) return `0${NB}%`;
  return `${((part / whole) * 100).toFixed(digits)}${NB}%`;
}

export function delta(now: number, prev: number): number {
  if (!prev) return 0;
  return Number((((now - prev) / prev) * 100).toFixed(1));
}

export function speed(mbps: number): string {
  if (!mbps) return '–';
  return mbps >= 1000 ? `${mbps / 1000}${NB}G` : `${mbps}${NB}M`;
}

export const RANGE_LABEL: Record<TimeRange, string> = {
  '15m': 'Last 15 minutes',
  '1h': 'Last hour',
  '6h': 'Last 6 hours',
  '24h': 'Last 24 hours',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days'
};

export const RANGE_PERIOD: Record<TimeRange, string> = {
  '15m': 'vs previous 15 min',
  '1h': 'vs previous hour',
  '6h': 'vs previous 6 h',
  '24h': 'vs previous day',
  '7d': 'vs previous week',
  '30d': 'vs previous 30 days'
};

/** Timeline stamp: the clock for today, the date before that. */
export function when(isoTime: string, now = Date.now()): string {
  const d = new Date(isoTime);
  if (new Date(now).toDateString() === d.toDateString()) return clock(isoTime);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}
