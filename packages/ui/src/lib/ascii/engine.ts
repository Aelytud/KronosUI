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


export type AsciiStyleId = 'constellation' | 'grain' | 'hexdump' | 'contours' | 'wind' | 'mist' | 'rain' | 'snow' | 'stars' | 'life';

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
    id: 'mist',
    name: 'Mist',
    idea: 'Thin banks of single braille dots that drift by. The quietest of all, for behind pictures and text.',
    frame(put, cols, rows, t) {
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const bank = fbm(x * 0.018 + t * 0.03, y * 0.055 - t * 0.008);
          const thick = Math.max(0, bank - 0.5) * 2.4;
          if (thick <= 0) continue;
          let m = 0;
          for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) if (hash(x * 2 + i, y * 4 + j) < thick * 0.42) m |= BITS[j]![i]!;
          if (m) put(x, y, braille(m), Math.min(1, 0.25 + thick * 1.5));
        }
    }
  },
  {
    id: 'rain',
    name: 'Rain',
    idea: 'Slanted streaks at three distances; near ones fall faster and leave a small splash.',
    init: (cols, rows, rnd) => Array.from({ length: Math.round((cols * rows) / 55) }, () => ({ x: rnd() * cols, y: rnd() * rows, z: rnd() })),
    frame(put, cols, rows, t, drops: { x: number; y: number; z: number }[]) {
      for (const d of drops) {
        const speed = 7 + d.z * 13;
        const run = d.y + t * speed;
        const turn = Math.floor(run / (rows + 6));
        const y = run - turn * (rows + 6);
        // Every fall begins somewhere else.
        const x = (d.x + hash(turn, d.x) * cols + y * 0.22) % cols;
        const len = 1 + Math.round(d.z * 3);
        for (let k = 0; k < len; k++) put(Math.round(x - k * 0.22), Math.floor(y) - k, d.z > 0.6 ? '|' : ':', (0.2 + d.z * 0.6) * (1 - k / (len + 1)));
        if (d.z > 0.6 && y > rows - 2) for (const s of [-2, 2]) put(Math.round(x) + s, rows - 2, '.', 0.6);
      }
    }
  },
  {
    id: 'snow',
    name: 'Snow',
    interactive: true,
    idea: 'Flakes that sway on their way down. The pointer blows them aside.',
    init: (cols, rows, rnd) => ({ p: Array.from({ length: Math.round((cols * rows) / 42) }, () => ({ x: rnd() * cols, y: rnd() * rows, z: rnd(), f: rnd() * 6.28 })) }),
    frame(put, cols, rows, t, s: { t?: number; p: { x: number; y: number; z: number; f: number }[] }, rnd, ptr) {
      const dt = step(s, t);
      for (const q of s.p) {
        q.y += (1.1 + q.z * 2.4) * dt;
        q.x += (Math.sin(t * 0.7 + q.f) * 1.1 + 0.4) * dt;
        const a = (q.x - ptr.x) * A, b = q.y - ptr.y;
        const near = ptr.on * Math.exp(-(a * a + b * b) / 30);
        if (near > 0.02) {
          q.x += (ptr.vx * 0.5 + a * 4) * near * dt;
          q.y += (ptr.vy * 0.5 + b * 2) * near * dt;
        }
        if (q.y >= rows) {
          q.y = -1;
          q.x = rnd() * cols;
        }
        if (q.x < 0) q.x += cols;
        else if (q.x >= cols) q.x -= cols;
        put(Math.round(q.x), Math.round(q.y), q.z > 0.82 ? '*' : q.z > 0.4 ? '·' : '.', 0.2 + q.z * 0.65);
      }
    }
  },
  {
    id: 'stars',
    name: 'Night sky',
    idea: 'Still stars that twinkle, a denser band across the sky and now and then a shooting star.',
    init: (cols, rows, rnd) =>
      Array.from({ length: Math.round((cols * rows) / 26) }, () => {
        const x = rnd() * cols;
        // Half of them lie in the band.
        const y = rnd() < 0.5 ? rows * (0.75 - (0.5 * x) / cols) + (rnd() + rnd() + rnd() - 1.5) * rows * 0.22 : rnd() * rows;
        return { x: Math.round(x), y: Math.round(y), z: rnd() ** 2, f: rnd() * 6.28 };
      }),
    frame(put, cols, rows, t, stars: { x: number; y: number; z: number; f: number }[]) {
      for (const s of stars) put(s.x, s.y, s.z > 0.85 ? '+' : s.z > 0.5 ? '*' : '.', (0.15 + s.z * 0.6) * (0.7 + 0.3 * Math.sin(t * (0.5 + s.z) + s.f)));
      const every = 11;
      const n = Math.floor(t / every);
      const age = t - n * every;
      if (age > 1.4) return;
      const x0 = cols * (0.15 + 0.6 * hash(n, 3)), y0 = rows * 0.45 * hash(n, 8);
      const tail = 12;
      for (let k = 0; k < tail; k++) {
        const u = age * 42 - k;
        if (u > 0) put(Math.round(x0 + u), Math.round(y0 + u * 0.24), k ? '-' : '*', (1 - k / tail) * Math.sin((age / 1.4) * Math.PI));
      }
    }
  },
  {
    id: 'life',
    name: 'Game of life',
    interactive: true,
    idea: "Conway's cells, eight to a character. They fade when they die, and the pointer brings new ones to life.",
    init(cols, rows, rnd) {
      const w = cols * 2, h = rows * 4;
      return { w, h, c: Uint8Array.from({ length: w * h }, () => (rnd() < 0.16 ? 1 : 0)), glow: new Float32Array(cols * rows), next: 0 };
    },
    frame(put, cols, rows, t, s: { w: number; h: number; c: Uint8Array; glow: Float32Array; next: number }, rnd, ptr) {
      const { w, h } = s;
      if (t >= s.next) {
        s.next = t + 0.16;
        const out = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) {
          const up = ((y + h - 1) % h) * w, me = y * w, down = ((y + 1) % h) * w;
          for (let x = 0; x < w; x++) {
            const l = (x + w - 1) % w, r = (x + 1) % w;
            const n = s.c[up + l]! + s.c[up + x]! + s.c[up + r]! + s.c[me + l]! + s.c[me + r]! + s.c[down + l]! + s.c[down + x]! + s.c[down + r]!;
            out[me + x] = n === 3 || (n === 2 && s.c[me + x]) ? 1 : 0;
          }
        }
        const sow = (cx: number, cy: number) => {
          for (let k = 0; k < 14; k++) {
            const x = Math.floor(cx + (rnd() - 0.5) * 8), y = Math.floor(cy + (rnd() - 0.5) * 8);
            if (x >= 0 && y >= 0 && x < w && y < h) out[y * w + x] = 1;
          }
        };
        // A little fresh life, or everything ends in still blocks.
        if (rnd() < 0.3) sow(rnd() * w, rnd() * h);
        if (ptr.on > 0.4 && Math.hypot(ptr.vx, ptr.vy) > 2) sow(ptr.x * 2, ptr.y * 4);
        s.c = out;
      }
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          let m = 0;
          for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) if (s.c[(y * 4 + j) * w + x * 2 + i]) m |= BITS[j]![i]!;
          const at = y * cols + x;
          s.glow[at] = m ? Math.min(1, s.glow[at]! + 0.25) : s.glow[at]! * 0.86;
          if (m) put(x, y, braille(m), 0.3 + s.glow[at]! * 0.5);
          else if (s.glow[at]! > 0.12) put(x, y, '·', s.glow[at]! * 0.35);
        }
    }
  }
];

export function asciiStyle(id: AsciiStyleId): AsciiStyle {
  return ASCII_STYLES.find((s) => s.id === id) ?? ASCII_STYLES[0]!;
}
