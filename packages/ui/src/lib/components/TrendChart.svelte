<script lang="ts">
  /**
   * A small responsive history chart for dashboard cards: area + line, min/max labels,
   * hover readout. Fills its container, so it fits any card size.
   */
  interface Props {
    values: number[];
    labels?: string[];
    unit?: string;
    label: string;
    /** Draw a dashed line at this value (a limit, a target). */
    threshold?: number;
  }
  let { values, labels = [], unit = '', label, threshold }: Props = $props();

  let hover = $state<number | null>(null);
  let box = $state<HTMLDivElement | null>(null);

  const lo = $derived(Math.min(...values, threshold ?? Infinity));
  const hi = $derived(Math.max(...values, threshold ?? -Infinity));
  const pad = $derived((hi - lo) * 0.12 || 1);
  const y = (v: number) => 100 - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * 100;
  const x = (i: number) => (values.length < 2 ? 0 : (i / (values.length - 1)) * 100);
  const line = $derived(values.map((v, i) => `${i ? 'L' : 'M'} ${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join(' '));
  const area = $derived(`${line} L 100 100 L 0 100 Z`);
  const fmt = (v: number) => `${Math.round(v * 10) / 10}${unit ? ` ${unit}` : ''}`;

  function onMove(e: PointerEvent): void {
    if (!box || values.length === 0) return;
    const r = box.getBoundingClientRect();
    hover = Math.round(((e.clientX - r.left) / r.width) * (values.length - 1));
  }
</script>

<div class="u-trend" bind:this={box} role="img" aria-label={`${label}: ${values.length ? `${fmt(values.at(-1) ?? 0)} now, between ${fmt(Math.min(...values))} and ${fmt(Math.max(...values))}` : 'no data'}`} onpointermove={onMove} onpointerleave={() => (hover = null)}>
  {#if values.length > 0}
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d={area} class="u-trend-area" />
    {#if threshold !== undefined}<line x1="0" x2="100" y1={y(threshold)} y2={y(threshold)} class="u-trend-th" />{/if}
    <path d={line} class="u-trend-line" />
    {#if hover !== null}<line x1={x(hover)} x2={x(hover)} y1="0" y2="100" class="u-trend-cursor" />{/if}
  </svg>
  <span class="u-trend-max u-num">{fmt(Math.max(...values))}</span>
  <span class="u-trend-min u-num">{fmt(Math.min(...values))}</span>
  {:else}<span class="u-trend-none">No data yet</span>{/if}
  {#if hover !== null && values[hover] !== undefined}
    <span class="u-trend-tip u-num" style:left={`${x(hover)}%`}>{labels[hover] ?? ''} · {fmt(values[hover] ?? 0)}</span>
  {/if}
</div>
