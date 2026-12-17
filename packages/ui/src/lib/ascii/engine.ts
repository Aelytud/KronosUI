/*
 * The kit's ASCII background styles. Each is a small program over a character grid: `init` builds
 * its state for a grid size, `frame` paints one frame into `put(x, y, ch, a)` where `a` (0..1) is
 * the ink strength. They are backgrounds only: use them faintly, behind content, never as a
 * picture of something in the interface. Each style is a small program over a character
 * grid: `init` builds its state for a grid size, `frame` paints one frame into `put(x, y, ch, a)`
 * where `a` (0..1) is the ink strength. All are meant as quiet backgrounds, never as pictures of
 * something in the interface.
 */

export type Put = (x: number, y: number, ch: string, a?: number) => void;

/** Smoothed pointer in cell units; `on` fades 0..1 with presence, pings are clicks or taps. */
export interface Pointer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  on: number;
  pings: { x: number; y: number; t: number }[];
}

export interface AsciiStyle {
  id: string;
  name: string;
  /** One line on what the approach is. */
  idea: string;
  init?: (cols: number, rows: number, rnd: () => number) => unknown;
  frame: (put: Put, cols: number, rows: number, t: number, state: any, rnd: () => number, ptr: Pointer) => void;
  /** Reacts to the pointer. */
  interactive?: boolean;
}

/** Cheap smooth 2D value noise. */
export function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, y: number): number {
  return noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;
}

/** Width of a cell relative to its height, for round shapes on a 2:1 grid. */
const A = 0.52;
const RAMP = ' .:-=+*#%@';
const ramp = (v: number) => RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.floor(v * RAMP.length)))]!;
const STROKES = ['-', '\\', '|', '/'];
/** Stroke glyph for a direction in square units (y down). */
function stroke(a: number): string {
  const m = ((a % Math.PI) + Math.PI) % Math.PI;
  return STROKES[Math.round(m / (Math.PI / 4)) % 4]!;
}
const BITS = [[0x1, 0x8], [0x2, 0x10], [0x4, 0x20], [0x40, 0x80]];
const braille = (m: number) => String.fromCharCode(0x2800 + m);

/** Frame time step, kept in the state so styles can integrate. */
function step(s: { t?: number }, t: number): number {
  const dt = s.t === undefined ? 0.066 : Math.max(0, Math.min(0.1, t - s.t));
  s.t = t;
  return dt;
}


export type AsciiStyleId = 'grain' | 'weather' | 'hexdump' | 'contours' | 'wind' | 'hill' | 'sonar' | 'sand' | 'constellation';

/** All styles, in gallery order. The interactive ones react to the pointer. */
export const ASCII_STYLES: (AsciiStyle & { id: AsciiStyleId })[] = [
  {
    id: 'constellation',
    name: 'Constellation',
    idea: 'Drifting beacons linked by dotted orbital paths.',
    init(cols, rows, rnd) {
      return Array.from({ length: Math.min(100, Math.ceil(cols * rows / 170)) },
        () => ({ x: rnd() * cols, y: rnd() * rows, phase: rnd() * Math.PI * 2 }));
    },
    frame(put, cols, rows, t, seeds: { x: number; y: number; phase: number }[]) {
      const stars = seeds.map(({ x, y, phase }) => ({
        x: Math.round(x + 3 * Math.cos(phase + t * 0.22)),
        y: Math.round(y + 1.5 * Math.sin(phase + t * 0.22)),
        phase
      }));
      for (const [i, a] of stars.entries()) {
        for (const b of stars.slice(i + 1)) {
          const dx = b.x - a.x, dy = b.y - a.y;
          const length = Math.hypot(dx * 0.52, dy);
          if (length >= 12) continue;
          const steps = Math.ceil(length);
          for (let k = 1; k < steps; k++) {
            const u = k / steps;
            const arc = Math.sin(u * Math.PI) * 0.12;
            put(Math.round(a.x + dx * u - dy * arc), Math.round(a.y + dy * u + dx * arc * 0.3),
              '·', (1 - length / 12) * 0.8);
          }
        }
      }
      for (const { x, y, phase } of stars) {
        put(x, y, phase < 2 ? '+' : '*', 0.78 + 0.22 * Math.sin(phase + t));
      }
    }
  },
  {
    id: 'grain',
    name: 'Braille fine grain',
    idea: 'Braille cells give 2×4 sub-pixels per character: a soft, high-resolution grain.',
    frame(put, cols, rows, t) {
      const bits = [[0x1, 0x8], [0x2, 0x10], [0x4, 0x20], [0x40, 0x80]];
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          let m = 0;
          for (let j = 0; j < 4; j++)
            for (let i = 0; i < 2; i++) {
              const v = fbm((x * 2 + i) * 0.035 + t * 0.05, (y * 4 + j) * 0.035 - t * 0.03);
              if (v > 0.52 + hash(x * 2 + i, y * 4 + j) * 0.12) m |= bits[j]![i]!;
            }
          if (m) put(x, y, String.fromCharCode(0x2800 + m), 0.6);
        }
    }
  },
  {
    id: 'weather',
    name: 'Weather chart',
    idea: 'Pressure lines around a few slow centres, with sparse wind ticks along them.',
    frame(put, cols, rows, t) {
      const centres = [0, 1, 2].map((i) => ({
        x: cols * (0.25 + 0.5 * noise(i * 7.1, t * 0.03)),
        y: rows * (0.2 + 0.6 * noise(i * 3.3 + 9, t * 0.025)),
        s: i % 2 ? -1 : 1
      }));
      const p = (x: number, y: number) => {
        let v = fbm(x * 0.03, y * 0.06) * 0.6;
        for (const c of centres) v += c.s * Math.exp(-(((x - c.x) * A) ** 2 + (y - c.y) ** 2) / 260);
        return v;
      };
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const h = p(x, y) * 7;
          const f = h - Math.floor(h);
          if (f < 0.07) put(x, y, Math.floor(h) % 4 === 0 ? ':' : '.', Math.floor(h) % 4 === 0 ? 0.7 : 0.45);
          else if (x % 8 === 0 && y % 4 === 0) {
            const gx = (p(x + 1, y) - p(x - 1, y)) / (2 * A), gy = (p(x, y + 1) - p(x, y - 1)) / 2;
            if (Math.hypot(gx, gy) > 0.02) put(x, y, stroke(Math.atan2(gx, -gy)), 0.35);
          }
        }
    }
  },
  {
    id: 'hexdump',
    name: 'Hex dump, scanned',
    idea: 'Memory dump blocks across the page, scrolling slowly. Bytes change and glow briefly; a diagonal band reads them.',
    frame(put, cols, rows, t) {
      const HEXD = '0123456789abcdef';
      const scroll = t * 0.9;
      const off = Math.floor(scroll);
      const BLOCK = 78;
      for (let y = 0; y < rows; y++) {
        const line = y + off;
        for (let bx = 0; bx * BLOCK < cols; bx++) {
          const x0 = bx * BLOCK + 2;
          const base = (bx * 0x4000 + line * 16) >>> 0;
          const addr = base.toString(16).padStart(6, '0');
          const band = (x: number) => 0.35 + 0.65 * Math.max(0, Math.sin((x * 0.5 + y - t * 14) * 0.05)) ** 6;
          for (let i = 0; i < 6; i++) put(x0 + i, y, addr[i]!, 0.22 * band(x0 + i));
          for (let b = 0; b < 16; b++) {
            const x = x0 + 8 + b * 3 + (b >= 8 ? 1 : 0);
            if (x + 1 >= cols) break;
            // Each byte has its own clock; when it ticks the value changes and glows for a moment.
            const rate = 0.15 + hash(line, b + bx * 16) * 0.6;
            const ph = t * rate + hash(b + bx * 16, line) * 10;
            const gen = Math.floor(ph);
            const v = Math.floor(hash(line * 16 + b, gen + bx * 97) * 256);
            const glow = Math.exp(-(ph - gen) * 6);
            const a = 0.45 * band(x) + glow * 0.5;
            put(x, y, HEXD[v >> 4]!, a);
            put(x + 1, y, HEXD[v & 15]!, a);
            const ax = x0 + 58 + b;
            if (ax < cols && ax < x0 + BLOCK - 2) put(ax, y, v >= 33 && v < 127 ? String.fromCharCode(v) : '.', 0.25 * band(ax) + glow * 0.3);
          }
        }
      }
    }
  },
  {
    id: 'contours',
    name: 'Braille contours',
    idea: 'Height lines drawn with braille sub-pixels: a contour map at four times the resolution.',
    frame(put, cols, rows, t) {
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          let m = 0;
          for (let j = 0; j < 4; j++)
            for (let i = 0; i < 2; i++) {
              const h = fbm((x * 2 + i) * 0.022 + t * 0.02, (y * 4 + j) * 0.022 - t * 0.015) * 10;
              if (h - Math.floor(h) < 0.1) m |= BITS[j]![i]!;
            }
          if (m) put(x, y, braille(m), 0.7);
        }
    }
  },
  {
    id: 'wind',
    name: 'Wind around you',
    interactive: true,
    idea: 'Wind streaks flow past the pointer as if it were a post in a stream, and close behind it.',
    init: (cols, rows, rnd) => ({ p: Array.from({ length: Math.round((cols * rows) / 11) }, () => ({ x: rnd() * cols, y: rnd() * rows })) }),
    frame(put, cols, rows, t, s: { t?: number; p: { x: number; y: number }[] }, rnd, ptr) {
      const dt = step(s, t);
      const U = 7 * A;
      const R = 7 * ptr.on;
      const R2 = R * R;
      for (const q of s.p) {
        const a = q.x * A - ptr.x * A, b = q.y - ptr.y;
        const r2 = a * a + b * b;
        let u = U, v = 0;
        if (R > 0.5 && r2 > 1e-3) {
          const r4 = r2 * r2;
          u = U * (1 - (R2 * (a * a - b * b)) / r4);
          v = (-U * 2 * a * b * R2) / r4;
        }
        v += (noise(q.x * 0.05, q.y * 0.1 + t * 0.2) - 0.5) * 1.2;
        const sp = Math.hypot(u, v);
        const ch = stroke(Math.atan2(v, u));
        const ux = u / A / (Math.hypot(u / A, v) || 1), uy = v / (Math.hypot(u / A, v) || 1);
        const near = R > 0.5 ? Math.max(0, 1 - (Math.sqrt(r2) - R) / (R * 2)) : 0;
        const a0 = Math.min(1, 0.25 + sp / (U * 4) + near * 0.35);
        for (let k = 0; k < 3; k++) put(Math.round(q.x - ux * k), Math.round(q.y - uy * k), k === 2 ? '.' : ch, a0 * (1 - k * 0.3));
        q.x += (u / A) * dt;
        q.y += v * dt;
        if (R > 0.5 && r2 < R2) {
          const k = (R * 1.02) / Math.sqrt(r2 || 1);
          q.x = ptr.x + (a * k) / A;
          q.y = ptr.y + b * k;
        }
        if (q.x >= cols || q.y < 0 || q.y >= rows) {
          q.x = -rnd() * 4;
          q.y = rnd() * rows;
        }
      }
    }
  },
  {
    id: 'hill',
    name: 'Contours with a hill',
    interactive: true,
    idea: 'The contour map rises under the pointer; height lines wrap round it. A click drops a ripple.',
    frame(put, cols, rows, t, _s, _r, ptr) {
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const d2 = ((x - ptr.x) * A) ** 2 + (y - ptr.y) ** 2;
          let h = fbm(x * 0.045 + t * 0.03, y * 0.09 - t * 0.02) * 9 + 2.6 * ptr.on * Math.exp(-d2 / 70);
          for (const p of ptr.pings) {
            const age = t - p.t;
            const d = Math.hypot((x - p.x) * A, y - p.y);
            h += 1.1 * Math.exp(-age * 0.9) * Math.exp(-((d - age * 13) ** 2) / 5);
          }
          const f = h - Math.floor(h);
          if (f < 0.09) put(x, y, Math.floor(h) % 3 === 0 ? '#' : '.', Math.floor(h) % 3 === 0 ? 0.9 : 0.55);
        }
    }
  },
  {
    id: 'sonar',
    name: 'Sonar',
    interactive: true,
    idea: 'Click to send a ping. The ring lights the grid as it passes and finds hidden contacts.',
    init: (cols, rows, rnd) => ({ c: Array.from({ length: 28 }, () => ({ x: rnd() * cols, y: rnd() * rows, hit: -99 })), auto: [] as { x: number; y: number; t: number }[], last: -99 }),
    frame(put, cols, rows, t, s: { c: { x: number; y: number; hit: number }[]; auto: { x: number; y: number; t: number }[]; last: number }, rnd, ptr) {
      const user = ptr.pings.length ? ptr.pings[ptr.pings.length - 1]!.t : -99;
      if (t - Math.max(s.last, user) > 7) {
        s.auto.push({ x: cols * (0.2 + rnd() * 0.6), y: rows * (0.2 + rnd() * 0.6), t });
        s.last = t;
      }
      while (s.auto.length && t - s.auto[0]!.t > 8) s.auto.shift();
      const pings = [...s.auto, ...ptr.pings];
      for (let y = 0; y < rows; y += 2)
        for (let x = 0; x < cols; x += 3) {
          let g = 0;
          for (const p of pings) {
            const age = t - p.t;
            const d = Math.hypot((x - p.x) * A, y - p.y);
            g += Math.exp(-((d - age * 16) ** 2) / 3) * Math.exp(-age * 0.45);
          }
          put(x, y, g > 0.15 ? ramp(0.3 + g * 0.5) : '.', 0.12 + Math.min(1, g) * 0.6);
        }
      for (const c of s.c) {
        for (const p of pings) {
          const age = t - p.t;
          if (Math.abs(Math.hypot((c.x - p.x) * A, c.y - p.y) - age * 16) < 1.5) c.hit = t;
        }
        const a = Math.exp(-(t - c.hit) * 0.5);
        if (a > 0.03) put(Math.round(c.x), Math.round(c.y), '+', a);
      }
    }
  },
  {
    id: 'sand',
    name: 'Braille sand',
    interactive: true,
    idea: 'A still braille grain. Moving the pointer stirs it up, the wake spreads a little and settles again.',
    init: () => ({}),
    frame(put, cols, rows, t, s: { t?: number; e?: Float32Array; f?: Float32Array; c?: number; px?: number; py?: number }, _r, ptr) {
      const dt = step(s, t);
      if (!s.e || s.c !== cols * rows) {
        s.e = new Float32Array(cols * rows);
        s.f = new Float32Array(cols * rows);
        s.c = cols * rows;
      }
      const e = s.e, f = s.f!;
      const speed = Math.hypot(ptr.vx * A, ptr.vy);
      const amt = ptr.on * Math.min(1, speed / 30) * dt * 6;
      const px = s.px ?? ptr.x, py = s.py ?? ptr.y;
      const n = Math.max(1, Math.ceil(Math.hypot(ptr.x - px, ptr.y - py)));
      if (amt > 0.001)
        for (let k = 0; k <= n; k++) {
          const cx = px + ((ptr.x - px) * k) / n, cy = py + ((ptr.y - py) * k) / n;
          for (let y = Math.floor(cy - 2); y <= cy + 2; y++)
            for (let x = Math.floor(cx - 4); x <= cx + 4; x++) {
              if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
              const d2 = ((x - cx) * A) ** 2 + (y - cy) ** 2;
              e[y * cols + x] = Math.min(1.4, e[y * cols + x]! + (amt / n) * 3 * Math.exp(-d2 / 2.5));
            }
        }
      s.px = ptr.x;
      s.py = ptr.y;
      const decay = Math.exp(-dt * 0.9);
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const nb = (e[i - 1] ?? 0) + (e[i + 1] ?? 0) + (e[i - cols] ?? 0) + (e[i + cols] ?? 0);
          f[i] = (e[i]! * 0.8 + nb * 0.05) * decay;
        }
      e.set(f);
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const w = e[y * cols + x]!;
          let m = 0;
          for (let j = 0; j < 4; j++)
            for (let i = 0; i < 2; i++) {
              const sx = x * 2 + i, sy = y * 4 + j;
              const dens = 0.05 + fbm(sx * 0.03 + t * 0.01, sy * 0.03) * 0.12 + w * 0.55;
              if (hash(sx, sy) < dens) m |= BITS[j]![i]!;
            }
          if (m) put(x, y, braille(m), 0.45 + Math.min(0.55, w * 0.6));
        }
    }
  }
];

export function asciiStyle(id: AsciiStyleId): AsciiStyle {
  return ASCII_STYLES.find((s) => s.id === id) ?? ASCII_STYLES[0]!;
}
