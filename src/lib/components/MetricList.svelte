<script lang="ts">
  import type { MetricItem } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import Num from './Num.svelte';
  import Sparkline from './Sparkline.svelte';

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
        <span class="u-metric-value" style:color={item.status?.tone && item.status.tone !== "success" ? `var(--${item.status.tone})` : undefined}>
          {#if item.number !== undefined}<Num value={item.number} animate format={item.format ?? ((n) => String(Math.round(n)))} />{:else}{item.value}{/if}{#if item.unit}&#160;<span class="u-metric-unit">{item.unit}</span>{/if}
        </span>
        {#if item.delta !== undefined}
          <span class={['u-delta', good === true ? 'is-good' : good === false ? 'is-bad' : ''].filter(Boolean).join(' ')}>
            <Icon name={item.delta >= 0 ? 'arrow-up' : 'arrow-down'} class="u-delta-arrow" />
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
