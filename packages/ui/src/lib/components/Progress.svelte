<script lang="ts">
  import type { SemanticColor } from '../platform/types.js';

  interface Props {
    value: number;
    max?: number;
    label: string;
    meta?: string;
    live?: boolean;
    color?: SemanticColor;
  }

  let { value, max = 100, label, meta, live = false, color }: Props = $props();
  const pct = $derived(max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0);
  // Grafana bar-gauge style steps: the fill turns amber from 80 % and red from 95 %.
  // A colour that is given wins once the work is done: full is good news there.
  const tone = $derived(color && pct >= 100 ? null : pct >= 95 ? 'danger' : pct >= 80 ? 'warning' : null);
  let ready = $state(false);
  $effect(() => {
    const id = requestAnimationFrame(() => (ready = true));
    return () => cancelAnimationFrame(id);
  });
</script>

<div class="u-progress">
  <div class="u-progress-head">
    <span>{label}</span>
    {#if meta}
      <span class="u-progress-meta u-num">{meta}</span>
    {/if}
  </div>
  <div class="u-progress-track" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
    <div
      class={['u-progress-fill', live && 'is-live', tone && `is-${tone}`].filter(Boolean).join(' ')}
      style:width="{ready ? pct : 0}%"
      style:--progress-color={!tone && color ? `var(--${color})` : undefined}
    ></div>
  </div>
</div>
