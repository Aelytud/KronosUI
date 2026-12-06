<script lang="ts">
  import { untrack } from 'svelte';
  import type { Tone } from '../platform/types.js';
  import { barPath, detectShift, slide, smoothPath } from './chart-kit.js';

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

  let { data, kind = 'line', min, target, tone, width = 104, height = 24, label = 'Trend' }: Props = $props();

  const uid = $props.id();
  const lo = $derived(min ?? (data.length ? Math.min(...data) : 0));
  const hi = $derived(data.length ? Math.max(...data, lo + 1) : 1);
  const PAD = 3;
  const dx = $derived(data.length > 1 ? (width - PAD * 2) / (data.length - 1) : 0);
  const yAt = (v: number) => height - PAD - ((v - lo) / (hi - lo || 1)) * (height - PAD * 2);
  const xAt = (i: number) => (data.length === 1 ? width / 2 : PAD + i * dx);

  const line = $derived(smoothPath(data.map((v, i) => [xAt(i), yAt(v)] as [number, number])));
  const area = $derived(
    data.length > 1 ? `${line} L${xAt(data.length - 1).toFixed(1)},${height} L${xAt(0).toFixed(1)},${height} Z` : ''
  );
  const last = $derived(data.length ? { x: xAt(data.length - 1), y: yAt(data[data.length - 1]!) } : null);
  const stroke = $derived(tone ? `var(--${tone})` : 'var(--data-1)');

  // A live window that advanced slides left instead of every sample wobbling in place.
  let layer = $state<SVGGElement | null>(null);
  let morph = $state(true);
  let prev: number[][] = [];
  let pending = 0;
  $effect.pre(() => {
    const next = [data];
    untrack(() => {
      const k = detectShift(prev, next);
      prev = [data.slice()];
      if (k > 0) {
        pending = k;
        morph = false;
      }
    });
  });
  $effect(() => {
    void data;
    if (pending === 0) return;
    const px = pending * (kind === 'bars' ? width / Math.max(data.length, 1) : untrack(() => dx));
    pending = 0;
    slide(layer, px, 600);
    requestAnimationFrame(() => requestAnimationFrame(() => (morph = true)));
  });
</script>

<svg class={['u-spark', !morph && 'no-morph']} {width} {height} viewBox="0 0 {width} {height}" role="img" aria-label={label}>
  <defs>
    <linearGradient id="{uid}-g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color={stroke} stop-opacity="0.24" />
      <stop offset="100%" stop-color={stroke} stop-opacity="0" />
    </linearGradient>
    <clipPath id="{uid}-c"><rect x="0" y="-4" width={width} height={height + 8} /></clipPath>
  </defs>
  <g clip-path="url(#{uid}-c)">
    <g class="u-spark-layer" bind:this={layer}>
      {#if kind === 'bars'}
        {@const slot = width / Math.max(data.length, 1)}
        {@const bw = Math.max(2, slot - 2)}
        {#each data as v, i}
          {@const h = Math.max(2, ((v - lo) / (hi - lo || 1)) * (height - 2))}
          {@const flagged = target !== undefined && v < target}
          <path
            class={['u-spark-bar', i === data.length - 1 && 'is-last', flagged && 'is-flag']}
            style:--i={i}
            style:d="path('{barPath(i * slot + (slot - bw) / 2, height - h, bw, h, Math.min(1.5, bw / 2))}')"
            style:fill={flagged ? 'var(--danger)' : i === data.length - 1 ? stroke : undefined}
          />
        {/each}
      {:else if data.length > 0}
        {#if area}
          <path class="u-spark-area" style:d="path('{area}')" fill="url(#{uid}-g)" />
        {/if}
        <path class="u-spark-line" style:d="path('{line}')" style:stroke={stroke} />
      {/if}
    </g>
  </g>
  {#if kind !== 'bars' && last}
    <circle class="u-spark-dot" cx={last.x} style:cy="{last.y.toFixed(1)}px" r="2.5" style:fill={stroke} />
  {/if}
</svg>
