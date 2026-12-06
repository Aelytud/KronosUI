<script lang="ts">
  interface Props {
    value: number;
    max?: number;
    center: string;
    sub?: string;
    label: string;
    size?: number;
    stroke?: number;
  }

  let {
    value,
    max = 100,
    center,
    sub,
    label,
    size = 112,
    stroke = 8
  }: Props = $props();

  const radius = $derived((size - stroke) / 2);
  const circumference = $derived(2 * Math.PI * radius);
  const ratio = $derived(max > 0 ? Math.min(1, Math.max(0, value / max)) : 0);
  // Starts empty and sweeps to its value once mounted; later changes ease along the ring.
  let ready = $state(false);
  $effect(() => {
    const id = requestAnimationFrame(() => (ready = true));
    return () => cancelAnimationFrame(id);
  });
  const dash = $derived(`${((ready ? ratio : 0) * circumference).toFixed(2)} ${circumference.toFixed(2)}`);
</script>

<div class="u-donut" style:width="{size}px" style:height="{size}px" role="img" aria-label={label}>
  <svg width={size} height={size} viewBox="0 0 {size} {size}">
    <circle
      class="u-donut-track"
      cx={size / 2}
      cy={size / 2}
      r={radius}
      stroke-width={stroke}
    />
    <circle
      class="u-donut-fill"
      cx={size / 2}
      cy={size / 2}
      r={radius}
      stroke-width={stroke}
      stroke-dasharray={dash}
      transform="rotate(-90 {size / 2} {size / 2})"
    />
  </svg>
  <div class="u-donut-center">
    <span class="u-donut-value">{center}</span>
    {#if sub}
      <span class="u-donut-sub">{sub}</span>
    {/if}
  </div>
</div>
