<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Tween } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import type { IconName, RailIconName, Tone } from '../platform/types.js';
  import { reducedMotion } from '../platform/motion.js';
  import Icon from './Icon.svelte';

  /**
   * One number with its context: what it is, the value, a line under it and an optional
   * trend or fill bar. Used for area tiles on a home page, resource use on a server
   * (2.1 / 4 GB), or a sensor on a dashboard.
   *
   * Moving along the trend scrubs it (value and time under the pointer, from `format` and
   * `labels`); numbers count to new values.
   */
  interface Props {
    label: string;
    icon?: IconName | RailIconName;
    value: string | number;
    unit?: string;
    /** Context under the value: "5 of 6 devices online". */
    sub?: string;
    /** Draws a smooth trend along the bottom of the tile. */
    trend?: number[];
    /** Time (or other) label per trend point, shown while scrubbing. */
    labels?: string[];
    /** Formats a trend value for the scrub readout; defaults to a rounded number + unit. */
    format?: (v: number) => string;
    /** 0..1: a fill bar instead of a trend, e.g. memory used of its limit. */
    fill?: number;
    /** Colours the value and the trend or bar; leave unset for normal. */
    tone?: Tone;
    href?: string;
    onclick?: () => void;
    loading?: boolean;
    /** Extra content on the right of the header, e.g. a menu. */
    aside?: Snippet;
    class?: string;
  }

  let {
    label,
    icon,
    value,
    unit,
    sub,
    trend,
    labels,
    format,
    fill,
    tone,
    href,
    onclick,
    loading = false,
    aside,
    class: className = ''
  }: Props = $props();

  const W = 240;
  const H = 44;
  const N = 40;
  const uid = $props.id();

  // Bucket to ~40 points, so a busy series stays calm; keep the source index of each bucket.
  const buckets = $derived.by(() => {
    if (!trend || trend.length < 2) return null;
    const n = Math.min(N, trend.length);
    const pts: { v: number; src: number }[] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.floor((i * trend.length) / n);
      const b = Math.max(a + 1, Math.floor(((i + 1) * trend.length) / n));
      const s = trend.slice(a, b);
      pts.push({ v: s.reduce((x, y) => x + y, 0) / s.length, src: b - 1 });
    }
    const vals = pts.map((p) => p.v);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    return { pts, lo, span: hi - lo || 1 };
  });

  const yOf = (v: number) => (buckets ? H - 4 - ((v - buckets.lo) / buckets.span) * (H - 12) : H);

  // Catmull-Rom through the buckets.
  const path = $derived.by(() => {
    if (!buckets) return null;
    const n = buckets.pts.length;
    const xy = buckets.pts.map((p, i) => [(i / (n - 1)) * W, yOf(p.v)] as const);
    let d = `M${xy[0]![0]},${xy[0]![1]}`;
    for (let i = 0; i < xy.length - 1; i++) {
      const p0 = xy[i - 1] ?? xy[i]!;
      const p1 = xy[i]!;
      const p2 = xy[i + 1]!;
      const p3 = xy[i + 2] ?? p2;
      d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
    }
    return { line: d, area: `${d} L${W},${H} L0,${H} Z`, xy };
  });

  /* --------------------------------------------------------- value count */
  const numeric = $derived(typeof value === 'number' && Number.isFinite(value));
  const tween = new Tween(0, { duration: 700, easing: cubicOut });
  let first = true;
  $effect(() => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return;
    // Count up on the first real value, glide on later ones.
    void tween.set(value, { duration: reducedMotion() ? 0 : first ? 900 : 500 });
    first = false;
  });
  const decimals = $derived(numeric && !Number.isInteger(value as number) ? 1 : 0);
  const shownValue = $derived(numeric ? tween.current.toFixed(decimals) : value);

  /* -------------------------------------------------------- pointer play */
  let el = $state<HTMLElement | null>(null);
  let px = $state(50);
  let over = $state(false);
  let scrub = $state<number | null>(null);

  function onMove(e: PointerEvent): void {
    if (!el) return;
    const r = el.getBoundingClientRect();
    px = ((e.clientX - r.left) / r.width) * 100;
    over = true;
    // Scrubbing only over the lower part, where the trend is.
    if (buckets && e.clientY - r.top > r.height - H - 18) {
      const i = Math.round((px / 100) * (buckets.pts.length - 1));
      scrub = Math.max(0, Math.min(buckets.pts.length - 1, i));
    } else {
      scrub = null;
    }
  }
  function onLeave(): void {
    over = false;
    scrub = null;
  }

  const scrubInfo = $derived.by(() => {
    if (scrub === null || !buckets || !path) return null;
    const p = buckets.pts[scrub]!;
    const [x, y] = path.xy[scrub]!;
    const text = format ? format(p.v) : `${Math.round(p.v * 10) / 10}${unit ? ` ${unit.split(' ')[0]}` : ''}`;
    return { x: (x / W) * 100, y, text, when: labels?.[p.src] };
  });

  // The value carries the tone; the trend stays the data colour so tiles read as one set.
  const color = 'var(--data-1)';
  const tag = $derived(href ? 'a' : onclick ? 'button' : 'div');
  const role = $derived(tag === 'div' ? undefined : tag === 'a' ? 'link' : 'button');
</script>

<svelte:element
  this={tag}
  bind:this={el}
  href={href}
  type={tag === 'button' ? 'button' : undefined}
  onclick={onclick}
  onpointermove={onMove}
  onpointerleave={onLeave}
  {role}
  class={['u-stat', href || onclick ? 'is-link' : '', tone ? `is-${tone}` : '', over ? 'is-over' : '', scrub !== null ? 'is-scrub' : '', className].filter(Boolean).join(' ')}
  style:--stat={tone ? `var(--${tone})` : color}
>
  <span class="u-stat-head">
    {#if icon}<span class="u-stat-icon"><Icon name={icon as IconName} size={16} /></span>{/if}
    <span class="u-stat-label">{label}</span>
    {#if aside}{@render aside()}{:else if href || onclick}<Icon name="arrow-right" size={14} class="u-stat-go" />{/if}
  </span>

  {#if loading}
    <span class="u-skel u-stat-skel-value"></span>
    <span class="u-skel is-text u-stat-skel-sub"></span>
  {:else}
    <span class="u-stat-value">{shownValue}{#if unit}<span class="u-stat-unit">{unit}</span>{/if}</span>
    {#if sub}<span class="u-stat-sub">{sub}</span>{/if}
  {/if}

  {#if fill !== undefined}
    <span class="u-stat-bar" aria-hidden="true"><span style:width="{loading ? 0 : Math.max(0, Math.min(1, fill)) * 100}%"></span></span>
  {:else if trend !== undefined}
    <span class="u-stat-chart" aria-hidden="true">
      <svg class="u-stat-spark" viewBox="0 0 {W} {H}" preserveAspectRatio="none">
        {#if path && !loading}
          <defs>
            <linearGradient id="{uid}-g" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color={color} stop-opacity="0.2" />
              <stop offset="1" stop-color={color} stop-opacity="0" />
            </linearGradient>
          </defs>
          <path class="u-stat-area" d={path.area} fill="url(#{uid}-g)" />
          <path class="u-stat-line" d={path.line} />
        {:else}
          <path class="u-cskel-line" d="M0,30 C40,28 70,34 100,29 S160,22 190,28 S225,32 240,26" />
        {/if}
      </svg>
      {#if scrubInfo}
        <span class="u-stat-cursor" style:left="{scrubInfo.x}%">
          <i style:top="{(scrubInfo.y / H) * 100}%"></i>
        </span>
        <span class={['u-stat-readout', scrubInfo.x > 62 ? 'is-left' : ''].filter(Boolean).join(' ')} style:left="{scrubInfo.x}%">
          <b>{scrubInfo.text}</b>{#if scrubInfo.when}<span>{scrubInfo.when}</span>{/if}
        </span>
      {/if}
    </span>
  {/if}
</svelte:element>
