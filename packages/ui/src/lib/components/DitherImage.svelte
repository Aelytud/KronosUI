<script lang="ts">
  import { reducedMotion } from '../platform/motion.js';
  /**
   * A picture shown through an ordered-dither filter: the image is sampled on a coarse grid
   * and each cell is lit or not against a 4x4 Bayer matrix, which gives the crosshatched
   * newsprint look. With `animate` slow waves of light drift through it. Covers its box like `object-fit: cover`. Without `src` it paints a
   * generated cloudscape. Colours come from the theme (`--ink` on transparent).
   */
  interface Props {
    /** Image URL (same origin or CORS enabled). */
    src?: string;
    /** Cell size in CSS px. */
    pitch?: number;
    /** Lift or drop the midtones, -1..1. */
    exposure?: number;
    /** Steepen the tones, 0.5..2. */
    contrast?: number;
    /** Tone curve: above 1 darkens the midtones (moodier), below 1 lifts them. */
    gamma?: number;
    /** Let the picture breathe: slow waves of light drift through it, like wind and haze. */
    animate?: boolean;
    /** Seed for the generated clouds. */
    seed?: number;
    class?: string;
  }

  let { src, pitch = 3, exposure = 0, contrast = 1.15, gamma = 1, animate = false, seed = 7, class: className = '' }: Props = $props();

  let canvas = $state<HTMLCanvasElement | null>(null);
  let box = $state<HTMLDivElement | null>(null);
  let ready = $state(false);

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

  // ---- generated clouds: value noise, fBm and a little domain warp ----
  function makeNoise(s: number) {
    const P = new Uint8Array(512);
    let r = s * 9301 + 49297;
    const rand = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    const base = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [base[i], base[j]] = [base[j]!, base[i]!];
    }
    for (let i = 0; i < 512; i++) P[i] = base[i & 255]!;
    const V = Float32Array.from({ length: 256 }, () => rand());
    const fade = (t: number) => t * t * (3 - 2 * t);
    return (x: number, y: number) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const a = V[P[(P[xi & 255]! + yi) & 511]!]!;
      const b = V[P[(P[(xi + 1) & 255]! + yi) & 511]!]!;
      const c = V[P[(P[xi & 255]! + yi + 1) & 511]!]!;
      const d = V[P[(P[(xi + 1) & 255]! + yi + 1) & 511]!]!;
      const u = fade(xf), v = fade(yf);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }

  function clouds(cols: number, rows: number, s: number): Float32Array {
    const n = makeNoise(s);
    const fbm = (x: number, y: number) => {
      let v = 0, amp = 0.5, f = 1;
      for (let o = 0; o < 5; o++) {
        v += amp * n(x * f, y * f);
        f *= 2.03;
        amp *= 0.5;
      }
      return v;
    };
    const out = new Float32Array(cols * rows);
    const sc = 4.2 / Math.max(cols, rows);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = i * sc, y = j * sc;
        const wx = fbm(x + 3.1, y + 1.7), wy = fbm(x - 2.3, y + 5.2);
        let v = fbm(x + wx * 1.6, y + wy * 1.6);
        // Brighter billows towards the bottom, like light under a cloud bank.
        v = v * 0.85 + (j / rows) * 0.35 - 0.12;
        // Rim light: sharpen the tops of the billows.
        v = Math.pow(Math.max(0, Math.min(1, (v - 0.3) * 1.9)), 1.6);
        out[j * cols + i] = v;
      }
    }
    return out;
  }

  function sampleImage(img: HTMLImageElement, cols: number, rows: number): Float32Array {
    const off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    const c = off.getContext('2d', { willReadFrequently: true })!;
    // cover
    const s = Math.max(cols / img.naturalWidth, rows / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    c.drawImage(img, (cols - w) / 2, (rows - h) / 2, w, h);
    const data = c.getImageData(0, 0, cols, rows).data;
    const raw = new Float32Array(cols * rows);
    for (let k = 0; k < raw.length; k++) {
      raw[k] = (0.2126 * data[k * 4]! + 0.7152 * data[k * 4 + 1]! + 0.0722 * data[k * 4 + 2]!) / 255;
    }
    // Tone mapping: blend of histogram equalisation and the plain image, so a photo that is
    // mostly bright sky or mostly dark ground still spreads over every dither step.
    const hist = new Uint32Array(256);
    for (const v of raw) hist[Math.min(255, Math.floor(v * 255))]!++;
    const cdf = new Float32Array(256);
    let acc = 0;
    for (let k = 0; k < 256; k++) cdf[k] = (acc += hist[k]!) / raw.length;
    const eq = (v: number) => cdf[Math.min(255, Math.floor(v * 255))]! * 0.7 + v * 0.3;
    const lo = 0;
    const span = 1;
    // Unsharp mask: keeps texture (grass, cloud edges) that the coarse grid would smear.
    const out = new Float32Array(raw.length);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        let sum = 0, n = 0;
        for (let dj = -1; dj <= 1; dj++) {
          for (let di = -1; di <= 1; di++) {
            const y = j + dj, x = i + di;
            if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
            sum += raw[y * cols + x]!;
            n++;
          }
        }
        const v = raw[j * cols + i]!;
        out[j * cols + i] = (eq(v) + (v - sum / n) * 1.6 - lo) / span;
      }
    }
    return out;
  }

  $effect(() => {
    const cv = canvas;
    const host = box;
    const url = src;
    const p = pitch, ex = exposure, ct = contrast, gm = gamma, sd = seed;
    const moving = animate && !reducedMotion();
    if (!cv || !host) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let img: HTMLImageElement | null = null;
    let cancelled = false;
    let raf = 0;
    let loop = 0;
    // Sampled once per size; frames only re-threshold it.
    let base: Float32Array | null = null;
    let cols = 0, rows = 0, W = 0, H = 0;
    const start = performance.now();

    const prepare = () => {
      W = host.clientWidth;
      H = host.clientHeight;
      if (!W || !H) return false;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / p);
      rows = Math.ceil(H / p);
      const lum = img ? sampleImage(img, cols, rows) : clouds(cols, rows, sd);
      for (let k = 0; k < lum.length; k++) {
        let v = Math.pow(Math.max(0, Math.min(1, lum[k]!)), gm);
        lum[k] = (v - 0.5) * ct + 0.5 + ex * 0.5;
      }
      base = lum;
      return true;
    };

    const draw = (t: number) => {
      if (!base) return;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = getComputedStyle(host).getPropertyValue('--ink').trim() || '#ddd';
      const dot = Math.max(1, p - 1);
      for (let j = 0; j < rows; j++) {
        const yf = j / rows;
        for (let i = 0; i < cols; i++) {
          let v = base[j * cols + i]!;
          if (t > 0) {
            // Two slow travelling waves: broad haze drifting right, and finer gusts that
            // grow towards the bottom (grass, water) where movement reads as wind.
            const haze = Math.sin(i * 0.035 - t * 0.35 + Math.sin(j * 0.02 + t * 0.15) * 1.5) * 0.05;
            const gust = Math.sin(i * 0.11 + j * 0.05 - t * 1.3 + Math.sin(i * 0.02 - t * 0.5) * 2) * 0.06 * yf * yf;
            v += haze + gust;
          }
          if (v > BAYER[(j & 3) * 4 + (i & 3)]!) ctx.fillRect(i * p, j * p, dot, dot);
        }
      }
      ready = true;
    };

    const paint = () => {
      if (!prepare()) return;
      draw(moving ? (performance.now() - start) / 1000 : 0);
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(paint);
    };
    if (moving) {
      let last = 0;
      const tick = (now: number) => {
        loop = requestAnimationFrame(tick);
        // ~15 fps: the dots step like film grain rather than sliding.
        if (now - last < 66 || document.hidden) return;
        last = now;
        draw((now - start) / 1000);
      };
      loop = requestAnimationFrame(tick);
    }

    if (url) {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => !cancelled && schedule();
      img.onerror = () => {
        img = null;
        if (!cancelled) schedule();
      };
      img.src = url;
    } else schedule();

    const ro = new ResizeObserver(schedule);
    ro.observe(host);
    // Repaint when the theme changes the ink colour.
    const mo = new MutationObserver(schedule);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(loop);
      ro.disconnect();
      mo.disconnect();
    };
  });
</script>

<div bind:this={box} class={['u-dither', 'u-dither-img', ready ? 'is-ready' : '', className].filter(Boolean).join(' ')} aria-hidden="true">
  <canvas bind:this={canvas}></canvas>
</div>
