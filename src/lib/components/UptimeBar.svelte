<script lang="ts">
  import type { UptimeDay, UptimeDayDetail } from '../platform/types.js';

  interface Props {
    label: string;
    percent: string;
    days: UptimeDay[];
    from?: string;
    end?: string;
  }

  let { label, percent, days, from = '30 d ago', end = 'Today' }: Props = $props();
  let hoverIdx = $state<number | null>(null);

  function normalize(day: UptimeDay): UptimeDayDetail {
    return typeof day === 'string' ? { state: day } : day;
  }

  const STATE_LABEL: Record<UptimeDayDetail['state'], string> = {
    up: 'Operational',
    degraded: 'Degraded',
    down: 'Outage',
    none: 'No data'
  };

  const hovered = $derived.by(() => {
    const d = hoverIdx !== null ? days[hoverIdx] : undefined;
    return d ? normalize(d) : null;
  });
  const tipPct = $derived(
    hoverIdx !== null && days.length > 1
      ? Math.min(88, Math.max(12, ((hoverIdx + 0.5) / days.length) * 100))
      : 50
  );
</script>

<div class={['u-uptime', hoverIdx !== null ? 'has-focus' : ''].filter(Boolean).join(' ')}>
  <div class="u-uptime-head">
    <span>{label}</span>
    <span class="u-uptime-pct">{percent}</span>
  </div>

  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="u-uptime-ticks" onmouseleave={() => (hoverIdx = null)}>
    {#each days as raw, idx}
      {@const d = normalize(raw)}
      <span
        class={['u-tick', `is-${d.state}`, hoverIdx === idx ? 'is-hover' : ''].filter(Boolean).join(' ')}
        onmouseenter={() => (hoverIdx = idx)}
      ></span>
    {/each}
  </div>

  {#if hovered}
    <div class="u-uptime-tip" style:left="{tipPct}%">
      <div
        class="u-uptime-tip-state"
        style:color={hovered.state === 'up'
          ? 'var(--success)'
          : hovered.state === 'degraded'
            ? 'var(--warning)'
            : hovered.state === 'down'
              ? 'var(--danger)'
              : 'var(--ink-muted)'}
      >
        {STATE_LABEL[hovered.state]}
      </div>
      {#if hovered.uptime || hovered.duration}
        <div class="u-uptime-tip-detail">
          {[hovered.uptime, hovered.duration].filter(Boolean).join(' · ')}
        </div>
      {/if}
      {#if hovered.note}
        <div class="u-muted">{hovered.note}</div>
      {/if}
    </div>
  {/if}

  <div class="u-uptime-axis">
    <span>{from}</span>
    <span>{end}</span>
  </div>
</div>
