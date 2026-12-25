<script lang="ts">
  import type { Tone } from '../platform/types.js';

  /**
   * A 270° arc for one bounded number: CPU of a server against its limit,
   * humidity, a battery. The arc turns warning and danger past the given
   * thresholds, so the tone always means something.
   */
  interface Props {
    value: number | null;
    min?: number;
    max?: number;
    label?: string;
    unit?: string;
    /** Under the value: "of 4 GB". */
    sub?: string;
    /** Fractions of the range (0..1) where the arc turns warning, then danger. */
    warnAt?: number;
    dangerAt?: number;
    /** Force a tone instead of the thresholds. */
    tone?: Tone;
    size?: number;
    format?: (v: number) => string;
    loading?: boolean;
    class?: string;
  }

  let {
    value,
    min = 0,
    max = 100,
    label,
    unit,
    sub,
    warnAt = 0.8,
    dangerAt = 0.95,
    tone,
    size = 132,
    format = (v) => String(Math.round(v)),
    loading = false,
    class: className = ''
  }: Props = $props();

  const R = 42;
  const SWEEP = 270;
  const C = 2 * Math.PI * R;
  const ARC = (C * SWEEP) / 360;

  const frac = $derived(value === null ? 0 : Math.max(0, Math.min(1, (value - min) / (max - min || 1))));
  const t = $derived<Tone | undefined>(tone ?? (value === null ? undefined : frac >= dangerAt ? 'danger' : frac >= warnAt ? 'warning' : undefined));
  const color = $derived(t ? `var(--${t})` : 'var(--data-1)');
</script>

<div
  class={['u-gauge', loading ? 'is-loading' : '', className].filter(Boolean).join(' ')}
  style:--size="{size}px"
  role="meter"
  aria-label={label}
  aria-valuemin={min}
  aria-valuemax={max}
  aria-valuenow={value ?? undefined}
>
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <circle class="u-gauge-track" cx="50" cy="50" r={R} stroke-dasharray="{ARC} {C}" transform="rotate(135 50 50)" />
    {#if frac > 0 && !loading}<circle
      class="u-gauge-fill"
      cx="50"
      cy="50"
      r={R}
      stroke={color}
      stroke-dasharray="{ARC * frac} {C}"
      transform="rotate(135 50 50)"
    />{/if}
  </svg>
  <div class="u-gauge-text">
    {#if loading}
      <span class="u-skel u-gauge-skel"></span>
    {:else}
      <span class="u-gauge-value" style:color={t ? color : undefined}>{value === null ? 'n/a' : format(value)}{#if unit && value !== null}<span class="u-gauge-unit">{unit}</span>{/if}</span>
    {/if}
    {#if sub}<span class="u-gauge-sub">{sub}</span>{/if}
  </div>
  {#if label}<span class="u-gauge-label">{label}</span>{/if}
</div>
