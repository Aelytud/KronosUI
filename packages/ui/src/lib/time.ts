const DAY = 86_400_000;
/** Up to which distance a unit is used, and how long it is. */
const UNITS: [limit: number, unit: Intl.RelativeTimeFormatUnit, ms: number][] = [
  [60_000, 'second', 1000],
  [3_600_000, 'minute', 60_000],
  [DAY, 'hour', 3_600_000],
  [30 * DAY, 'day', DAY],
  [365 * DAY, 'month', 30 * DAY],
  [Infinity, 'year', 365 * DAY]
];

/** "3 days ago", "in 2 months", always in English like the rest of the interface. */
export function relativeTime(iso: string): string {
  const diff = Date.parse(iso) - Date.now();
  if (!Number.isFinite(diff)) return iso;
  const [, unit, ms] = UNITS.find(([limit]) => Math.abs(diff) < limit) ?? UNITS[5]!;
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.round(diff / ms), unit);
}
