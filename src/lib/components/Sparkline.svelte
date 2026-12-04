<script lang="ts">
  import type { Tone } from '../platform/types.js';

  interface Props {
    data: number[];
    kind?: 'line' | 'bars';
    min?: number;
    target?: number;
    tone?: Tone;
    width?: number;
    height?: number;
    label?: string;
  }

  let {
    data,
    kind = 'line',
    min,
    target,
    tone,
    width = 104,
    height = 24,
    label = 'Trend'
  }: Props = $props();

  const lo = $derived(min ?? (data.length ? Math.min(...data) : 0));
  const hi = $derived(data.length ? Math.max(...data, lo + 1) : 1);

  const linePoints = $derived.by(() => {
    if (data.length === 0) return '';
    return data
      .map((v, i) => {
        const x = data.length === 1 ? width / 2 : (i / (data.length - 1)) * (width - 4) + 2;
        const y = height - 3 - ((v - lo) / (hi - lo || 1)) * (height - 6);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  });

  const lastPoint = $derived.by(() => {
    if (data.length === 0) return null;
    const v = data[data.length - 1] ?? 0;
    const x = data.length === 1 ? width / 2 : width - 2;
    const y = height - 3 - ((v - lo) / (hi - lo || 1)) * (height - 6);
    return { x, y };
  });

  const strokeColor = $derived(tone ? `var(--${tone})` : 'var(--data-1)');
</script>

<svg
  class="u-spark"
  {width}
  {height}
  viewBox="0 0 {width} {height}"
  role="img"
  aria-label={label}
>
  {#if kind === 'bars'}
    {@const slot = width / Math.max(data.length, 1)}
    {#each data as v, i}
      {@const h = Math.max(2, ((v - lo) / (hi - lo || 1)) * (height - 2))}
      {@const flagged = target !== undefined && v < target}
      {@const isLast = i === data.length - 1}
      <rect
        class={['u-spark-bar', isLast ? 'is-last' : '', flagged ? 'is-flag' : ''].filter(Boolean).join(' ')}
        x={i * slot + 1}
        y={height - h}
        width={Math.max(2, slot - 2)}
        height={h}
        style:fill={flagged ? 'var(--danger)' : isLast ? strokeColor : undefined}
      />
    {/each}
  {:else if data.length > 0}
    <polyline class="u-spark-line" points={linePoints} style:stroke={strokeColor} />
    {#if lastPoint}
      <circle
        class="u-spark-dot"
        cx={lastPoint.x}
        cy={lastPoint.y}
        r="2.5"
        style:fill={strokeColor}
      />
    {/if}
  {/if}
</svg>
