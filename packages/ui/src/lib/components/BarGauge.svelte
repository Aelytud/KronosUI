<script lang="ts" module>
  import type { SemanticColor } from '../platform/types.js';

  export interface BarGaugeItem {
    label: string;
    value: number;
    max?: number;
    unit?: string;
    display?: string;
    color?: SemanticColor;
    warnAt?: number;
    dangerAt?: number;
    sub?: string;
  }
</script>

<script lang="ts">
  import { formatUnit } from './chart-kit.js';

  /**
   * Grafana Bar Gauge: horizontal meter with side tabular readout and per-cell
   * threshold stepping across base -> warnAt -> dangerAt.
   */
  interface Props {
    items: BarGaugeItem[];
    mode?: 'gradient' | 'lcd' | 'basic';
    loading?: boolean;
    class?: string;
  }

  let {
    items,
    mode = 'basic',
    loading = false,
    class: className = ''
  }: Props = $props();

  const SEGMENTS = 28;

  function itemPct(item: BarGaugeItem): number {
    const m = item.max ?? (item.unit === '%' ? 100 : null) ?? Math.max(1, ...items.map((x) => x.value));
    return m > 0 ? Math.min(100, Math.max(0, (item.value / m) * 100)) : 0;
  }

  function baseColor(item: BarGaugeItem): string {
    return item.color ? `var(--${item.color})` : 'var(--emerald)';
  }

  function valueColor(item: BarGaugeItem, pct: number): string {
    const frac = pct / 100;
    const warn = item.warnAt ?? 0.8;
    const danger = item.dangerAt ?? 0.95;
    if (frac >= danger) return 'var(--rose)';
    if (frac >= warn) return 'var(--amber)';
    return baseColor(item);
  }

  function cellColor(item: BarGaugeItem, idx: number): string {
    const pos = (idx + 0.5) / SEGMENTS;
    const warn = item.warnAt ?? 0.8;
    const danger = item.dangerAt ?? 0.95;
    if (pos >= danger) return 'var(--rose)';
    if (pos >= warn) return 'var(--amber)';
    return baseColor(item);
  }
</script>

{#if loading}
  <div class={['u-bgauge', 'is-skel', className].filter(Boolean).join(' ')} aria-hidden="true">
    {#each Array(4) as _, i}
      <div class="u-bgauge-row">
        <span class="u-skel is-text" style:width="{[34, 42, 28, 38][i % 4]}%"></span>
        <span class="u-skel" style:height="12px" style:width="100%"></span>
      </div>
    {/each}
  </div>
{:else}
  <div class={['u-bgauge', `is-${mode}`, className].filter(Boolean).join(' ')}>
    {#each items as item (item.label)}
      {@const pct = itemPct(item)}
      {@const col = valueColor(item, pct)}
      {@const lit = Math.round((pct / 100) * SEGMENTS)}
      {@const warnPct = (item.warnAt ?? 0.8) * 100}
      <div class="u-bgauge-row" style:--bg-c={col}>
        <div class="u-bgauge-meta">
          <span class="u-bgauge-label">{item.label}</span>
          {#if item.sub}
            <span class="u-bgauge-sub">{item.sub}</span>
          {/if}
        </div>

        <div class="u-bgauge-meter">
          {#if mode === 'lcd'}
            <div class="u-bgauge-lcd" role="meter" aria-label={item.label} aria-valuenow={item.value} aria-valuemin={0} aria-valuemax={item.max ?? 100}>
              {#each Array(SEGMENTS) as _, idx}
                <span
                  class={['u-bgauge-cell', idx < lit && 'is-on'].filter(Boolean).join(' ')}
                  style:--cell-c={cellColor(item, idx)}
                ></span>
              {/each}
            </div>
          {:else}
            <div class="u-bgauge-track" role="meter" aria-label={item.label} aria-valuenow={item.value} aria-valuemin={0} aria-valuemax={item.max ?? 100}>
              <div
                class="u-bgauge-fill"
                style:width="{pct}%"
                style:--bg-base={baseColor(item)}
                style:--bg-warn-stop="{warnPct}%"
              ></div>
            </div>
          {/if}
          <span class="u-bgauge-val">{item.display ?? formatUnit(item.value, item.unit ?? '')}</span>
        </div>
      </div>
    {/each}
  </div>
{/if}
