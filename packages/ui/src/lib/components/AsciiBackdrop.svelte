<script lang="ts" module>
  /** Motifs for the moving ASCII background. */
  export type AsciiBackdropVariant = 'plasma' | 'waves' | 'rain' | 'terrain' | 'orbit';
</script>

<script lang="ts">
  /*
   * A full-bleed field of moving ASCII characters for login screens and empty heroes. Plain text
   * in a <pre>, redrawn about 12 times a second (paused while the tab is hidden), brighter around
   * the pointer. With `prefers-reduced-motion` it draws a single still frame. Decorative only.
   */
  import { onMount } from 'svelte';

  interface Props {
    variant?: AsciiBackdropVariant;
    /** Animation speed multiplier. */
    speed?: number;
    /** Varies the picture between apps that use the same motif. */
    seed?: number;
    /** Keep the middle calm, e.g. behind a form. */
    calmCenter?: boolean;
    class?: string;
  }

  let { variant = 'plasma', speed = 1, seed = 1, calmCenter = true, class: className = '' }: Props = $props();

  let host: HTMLDivElement;
  let pre: HTMLPreElement;

  const RAMP = ' .,:;-=+*#%@';
  const RAIN = '01:.+*<>/\\|=';

  onMount(() => {
    let cols = 0;
    let rows = 0;
    let cw = 8;
    let ch = 16;
    let px = -1e4;
    let py = -1e4;
    let glow = 0;
    let raf = 0;
    let last = 0;
    const t0 = performance.now() - seed * 7919;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    // Per-column rain state, rebuilt on resize.
    let drops: { speed: number; offset: number; len: number }[] = [];
    const rand = (n: number) => {
      const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    function measure(): void {
      const probe = document.createElement('span');
      probe.textContent = 'MMMMMMMMMM';
      pre.appendChild(probe);
      const r = probe.getBoundingClientRect();
      pre.removeChild(probe);
      cw = r.width / 10 || 8;
      ch = r.height || 16;
      cols = Math.ceil(host.clientWidth / cw) + 1;
      rows = Math.ceil(host.clientHeight / ch) + 1;
      drops = Array.from({ length: cols }, (_, i) => ({
        speed: 6 + rand(i) * 14,
        offset: rand(i + 1000) * 200,
        len: 6 + Math.floor(rand(i + 2000) * 16)
      }));
    }

    function field(x: number, y: number, t: number): number {
      switch (variant) {
        case 'waves': {
          const base = rows * 0.35 + Math.sin(x * 0.045 + t * 0.6) * rows * 0.12 + Math.sin(x * 0.11 - t * 0.9) * rows * 0.05;
          const d = y - base - Math.sin(x * 0.02 + y * 0.08 + t * 0.4) * 3;
          return d < 0 ? 0 : Math.min(1, 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(d * 0.35 - t * 1.4 + x * 0.03)) * Math.min(1, d / 10));
        }
        case 'rain': {
          const drop = drops[x];
          if (!drop) return 0;
          const head = ((t * drop.speed + drop.offset) % (rows + drop.len + 20)) - 10;
          const k = head - y;
          return k >= 0 && k < drop.len ? 1 - k / drop.len : 0;
        }
        case 'terrain': {
          const v =
            Math.sin(x * 0.05 + t * 0.15) * Math.cos(y * 0.11 - t * 0.1) +
            0.6 * Math.sin((x * 0.09 - y * 0.07) + t * 0.22) +
            0.35 * Math.cos(Math.hypot(x - cols * 0.7, (y - rows * 0.4) * 2) * 0.09 - t * 0.5);
          const band = (v * 4 + 8) % 1;
          return band < 0.14 ? 0.85 : band < 0.22 ? 0.35 : 0.04;
        }
        case 'orbit': {
          const cx = cols / 2;
          const cy = rows / 2;
          const dx = (x - cx) / cols;
          const dy = ((y - cy) / rows) * 0.9;
          const r = Math.hypot(dx, dy);
          const a = Math.atan2(dy, dx);
          const ring = Math.sin(r * 38 - t * 1.2) * 0.5 + 0.5;
          const arms = Math.sin(a * 3 + r * 14 - t * 0.8) * 0.5 + 0.5;
          return Math.max(0, Math.min(1, ring * arms * (1.25 - r * 1.4)));
        }
        default: {
          const v =
            Math.sin(x * 0.07 + t) +
            Math.sin(y * 0.16 - t * 0.7) +
            Math.sin((x + y * 1.6) * 0.045 + t * 0.5) +
            Math.sin(Math.hypot(x - cols / 2, (y - rows / 2) * 2) * 0.06 - t * 0.9);
          return (v + 4) / 8;
        }
      }
    }

    function draw(now: number): void {
      const t = ((now - t0) / 1000) * speed;
      glow += ((px > -1e3 ? 1 : 0) - glow) * 0.15;
      const pcx = px / cw;
      const pcy = py / ch;
      const ccx = cols / 2;
      const ccy = rows / 2;
      const charset = variant === 'rain' ? RAIN : RAMP;
      let out = '';
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          let v = field(x, y, t);
          if (glow > 0.01) {
            const dx = x - pcx;
            const dy = (y - pcy) * 2;
            v += glow * 0.5 * Math.exp(-(dx * dx + dy * dy) / 140);
          }
          if (calmCenter) {
            const dx = (x - ccx) / (cols * 0.32);
            const dy = (y - ccy) / (rows * 0.42);
            const d = dx * dx + dy * dy;
            if (d < 1) v *= 0.15 + 0.85 * d;
          }
          if (variant === 'rain') {
            out += v <= 0.02 ? ' ' : charset[Math.floor(rand(x * 31 + y * 17 + Math.floor(t * 3)) * charset.length)] ?? '.';
          } else {
            const i = Math.max(0, Math.min(charset.length - 1, Math.floor(v * charset.length)));
            out += charset[i];
          }
        }
        out += '\n';
      }
      pre.textContent = out;
    }

    function loop(now: number): void {
      raf = requestAnimationFrame(loop);
      if (document.visibilityState !== 'visible' || now - last < 80) return;
      last = now;
      draw(now);
    }

    measure();
    draw(performance.now());
    const ro = new ResizeObserver(() => {
      measure();
      draw(performance.now());
    });
    ro.observe(host);
    if (!reduced) raf = requestAnimationFrame(loop);

    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      px = e.clientX - r.left;
      py = e.clientY - r.top;
    };
    const leave = () => {
      px = -1e4;
      py = -1e4;
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
    };
  });
</script>

<div bind:this={host} class={['u-ascii-bg', className].filter(Boolean).join(' ')} aria-hidden="true">
  <pre bind:this={pre}></pre>
</div>

<style>
  .u-ascii-bg {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    user-select: none;
    -webkit-mask-image: radial-gradient(ellipse at center, #000 55%, transparent 100%);
    mask-image: radial-gradient(ellipse at center, #000 55%, transparent 100%);
  }
  pre {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 13px;
    line-height: 16px;
    letter-spacing: 0;
    white-space: pre;
    color: color-mix(in srgb, var(--ink) 34%, transparent);
  }
  :global([data-theme='light']) pre {
    color: color-mix(in srgb, var(--ink) 30%, transparent);
  }
</style>
