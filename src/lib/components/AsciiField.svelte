<script lang="ts">
  interface Props {
    pattern?: 'contours' | 'dither' | 'flow' | 'waves' | 'grain';
    from?: 'right' | 'left' | 'top' | 'bottom';
    fade?: 'left' | 'right' | 'edges' | 'bottom';
    lens?: boolean;
    animate?: boolean;
    speed?: number;
    seed?: number;
    scale?: number;
    levels?: number;
    opacity?: number;
    class?: string;
  }

  let {
    pattern = 'contours',
    fade = 'left',
    lens = false,
    animate = false,
    speed = 1,
    seed = 7,
    scale = 1,
    levels = 5,
    opacity,
    class: className = ''
  }: Props = $props();

  let container = $state<HTMLDivElement | null>(null);
  let cols = $state(80);
  let rows = $state(24);
  let tick = $state(0);
  let pointer = $state<{ x: number; y: number; lit: boolean }>({ x: -999, y: -999, lit: false });

  function hash(x: number, y: number): number {
    const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
    return n - Math.floor(n);
  }

  function valueAt(x: number, y: number, t: number): number {
    const sx = (x * 0.14) / scale + t * 0.04;
    const sy = (y * 0.28) / scale;
    if (pattern === 'dither') {
      return Math.max(0, Math.min(1, x / Math.max(cols, 1) + Math.sin(sy) * 0.12));
    }
    if (pattern === 'waves') {
      return 0.5 + 0.45 * Math.sin(sx * 1.4 + Math.cos(sy * 0.9) * 1.2);
    }
    if (pattern === 'grain') {
      return hash(Math.floor(x), Math.floor(y + (t % 4)));
    }
    return (
      0.5 +
      0.3 * Math.sin(sx + Math.cos(sy * 1.3)) +
      0.2 * Math.cos(sy * 1.7 - sx * 0.8)
    );
  }

  const gridText = $derived.by(() => {
    const lines: string[] = [];
    const ditherRamp = ' .:-=+*#';
    const flowChars = '-/\\|';

    for (let y = 0; y < rows; y += 1) {
      let row = '';
      for (let x = 0; x < cols; x += 1) {
        const v = valueAt(x, y, tick);
        if (pattern === 'dither') {
          const idx = Math.min(ditherRamp.length - 1, Math.max(0, Math.floor(v * ditherRamp.length)));
          row += ditherRamp[idx] ?? ' ';
        } else if (pattern === 'grain') {
          row += v > 0.92 ? '+' : v > 0.84 ? ':' : v > 0.72 ? '.' : ' ';
        } else if (pattern === 'flow' || pattern === 'waves') {
          const idx = Math.abs(Math.floor(v * flowChars.length)) % flowChars.length;
          row += v > 0.22 ? (flowChars[idx] ?? '-') : ' ';
        } else {
          // contours
          const band = Math.floor(v * levels);
          const rightBand = Math.floor(valueAt(x + 1, y, tick) * levels);
          const downBand = Math.floor(valueAt(x, y + 1, tick) * levels);
          if (band !== rightBand && band !== downBand) {
            row += '/';
          } else if (band !== rightBand) {
            row += '|';
          } else if (band !== downBand) {
            row += '-';
          } else {
            row += ' ';
          }
        }
      }
      lines.push(row);
    }
    return lines.join('\n');
  });

  $effect(() => {
    if (!container || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      if (!container) return;
      cols = Math.max(24, Math.ceil(container.clientWidth / 7.2) + 2);
      rows = Math.max(8, Math.ceil(container.clientHeight / 14) + 1);
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  });

  $effect(() => {
    if (!animate || typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        tick += 1 * speed;
      }
    }, 120);
    return () => window.clearInterval(interval);
  });

  function handleMove(event: MouseEvent): void {
    if (!lens || !container) return;
    const rect = container.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top, lit: true };
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  bind:this={container}
  aria-hidden="true"
  class={[
    'u-asciifield',
    `is-fade-${fade}`,
    pointer.lit ? 'is-lit' : '',
    className
  ]
    .filter(Boolean)
    .join(' ')}
  style:--af-o={opacity}
  style:--mx="{pointer.x}px"
  style:--my="{pointer.y}px"
  onmousemove={handleMove}
  onmouseleave={() => (pointer = { ...pointer, lit: false })}
>
  <pre class="u-af-base">{gridText}</pre>
  {#if lens}
    <pre class="u-af-lens">{gridText}</pre>
  {/if}
</div>
