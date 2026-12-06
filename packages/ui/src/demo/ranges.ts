import type { RangeOption } from '$lib';

export const RANGE_OPTIONS: RangeOption[] = [
  { value: '15m', label: 'Last 15 minutes', short: '15 min' },
  { value: '1h', label: 'Last hour', short: '1 h' },
  { value: '6h', label: 'Last 6 hours', short: '6 h' },
  { value: '24h', label: 'Last 24 hours', short: '24 h' },
  { value: '7d', label: 'Last 7 days', short: '7 d' },
  { value: '30d', label: 'Last 30 days', short: '30 d' }
];
