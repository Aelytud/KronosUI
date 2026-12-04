<script lang="ts">
  import type { MetricItem } from '../platform/types.js';
  import Sparkline from './Sparkline.svelte';
  import Status from './Status.svelte';

  interface Props {
    label?: string;
    items: MetricItem[];
  }

  let { label, items }: Props = $props();
</script>

<div class="u-metrics" role="list" aria-label={label ?? 'Key metrics'}>
  {#each items as item}
    {@const good =
      item.delta === undefined
        ? null
        : item.goodWhen === 'down'
          ? item.delta <= 0
          : item.delta >= 0}
    <div class="u-metric" role="listitem">
      <div class="u-metric-text">
        <span class="u-metric-label">
          {#if item.status}
            <Status tone={item.status.tone} />
          {/if}
          <span>{item.label}</span>
        </span>
        {#if item.description}
          <span class="u-metric-desc">{item.description}</span>
        {/if}
      </div>

      <div class="u-metric-trend">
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

      <div class="u-metric-now">
        <span class="u-metric-value">
          {item.value}{#if item.unit}&#160;<span class="u-metric-unit">{item.unit}</span>{/if}
        </span>
        {#if item.delta !== undefined}
          <span class={['u-delta', good === true ? 'is-good' : good === false ? 'is-bad' : ''].filter(Boolean).join(' ')}>
            <span class="u-delta-arrow">{item.delta >= 0 ? '▲' : '▼'}</span>
            <span>{Math.abs(item.delta).toFixed(item.digits ?? 1)}{item.deltaUnit ?? '%'}</span>
            {#if item.period}
              <span class="u-delta-period">{item.period}</span>
            {/if}
          </span>
        {:else if item.note}
          <span class="u-muted" style:font-size="13px">{item.note}</span>
        {/if}
      </div>
    </div>
  {/each}
</div>
