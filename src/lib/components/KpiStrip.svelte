<script lang="ts">
  import type { KpiItem } from '../platform/types.js';
  import Sparkline from './Sparkline.svelte';

  interface Props {
    items: KpiItem[];
  }

  let { items }: Props = $props();
</script>

<div class="u-kpis">
  {#each items as item}
    {@const good =
      item.delta === undefined
        ? null
        : item.goodWhen === 'down'
          ? item.delta <= 0
          : item.delta >= 0}
    <div class="u-kpi">
      <span class="u-kpi-label">{item.label}</span>
      <div class="u-kpi-row">
        <span class="u-kpi-value">
          {item.value}{#if item.unit}&#160;<span class="u-kpi-unit">{item.unit}</span>{/if}
        </span>
        {#if item.trend && item.trend.length > 0}
          <Sparkline
            data={item.trend}
            kind={item.trendKind}
            min={item.trendMin}
            target={item.trendTarget}
            tone={item.trendTone}
            label={item.label}
          />
        {/if}
      </div>
      {#if item.delta !== undefined || item.note}
        <div class="u-kpi-note">
          {#if item.delta !== undefined}
            <span class={['u-delta', good === true ? 'is-good' : good === false ? 'is-bad' : ''].filter(Boolean).join(' ')}>
              <span class="u-delta-arrow">{item.delta >= 0 ? '▲' : '▼'}</span>
              <span>{Math.abs(item.delta).toFixed(item.digits ?? 1)}{item.deltaUnit ?? '%'}</span>
              {#if item.period}
                <span class="u-delta-period">{item.period}</span>
              {/if}
            </span>
          {:else if item.note}
            <span>{item.note}</span>
          {/if}
        </div>
      {/if}
    </div>
  {/each}
</div>
