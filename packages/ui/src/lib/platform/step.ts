export interface StepRange {
  step?: number | string | null;
  min?: number | string | null;
  max?: number | string | null;
}

const num = (x: unknown, fallback: number): number => {
  const n = x === '' || x === null || x === undefined ? NaN : Number(x);
  return Number.isFinite(n) ? n : fallback;
};

/**
 * The next multiple of the step above or below a value, within min and max. Browsers count from
 * `min` instead: with a minimum of 0.25 and steps of 0.5 they go 0.25, 0.75, 1.25.
 */
export function stepValue(value: unknown, direction: 1 | -1, range: StepRange = {}): number {
  const step = num(range.step, 1) > 0 ? num(range.step, 1) : 1;
  const min = num(range.min, -Infinity);
  const max = num(range.max, Infinity);
  const at = num(value, NaN);
  if (Number.isNaN(at)) return Math.min(max, Math.max(min, direction > 0 ? step : 0));
  const steps = at / step;
  const next = (direction > 0 ? Math.floor(steps + 1e-9) + 1 : Math.ceil(steps - 1e-9) - 1) * step;
  // 0.1 * 3 is 0.30000000000000004
  return Math.min(max, Math.max(min, Number(next.toFixed(10))));
}
