<script lang="ts">
  /*
   * A quiet ASCII background layer: runs one style from `ascii/engine.ts` on a canvas that fills
   * its positioned parent. Animates only while visible (about 15 frames a second, 30 when
   * interactive); with reduced motion it draws a single still frame and ignores the pointer.
   * Ink is `--ascii-ink` (default: the text colour); `strength` is the strongest opacity, so keep
   * it low. Never in place of a logo, icon or illustration.
   */
  import { onMount } from 'svelte';
  import { asciiStyle, type AsciiStyleId, type Pointer } from '../ascii/engine.js';

  interface Props {
    variant: AsciiStyleId;
    /** Font size of one cell in px. */
    cell?: number;
    /** Ink colour; defaults to the text colour. */
    ink?: string;
    /** Strongest ink opacity. */
    strength?: number;
    speed?: number;
    /** Follow the pointer (smoothed) and pass it to the style; clicks become pings. */
    interactive?: boolean;
    /** Behind a page that scrolls: the drawing glides up with it, slower than the page. */
    drift?: boolean;
    class?: string;
  }
  let { variant, cell = 13, ink, strength = 0.2, speed, interactive = false, drift = false, class: className = '' }: Props = $props();
  const style = $derived(asciiStyle(variant));

  let host: HTMLDivElement;
  let canvas: HTMLCanvasElement;

  onMount(() => {
    const ctx = canvas.getContext('2d')!;
    let cols = 0, rows = 0, cw = 0, ch = 0, dpr = 1;
    let state: unknown;
    let seed = 1;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    let visible = true;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    /*
     * With `drift` the drawing glides up as the page scrolls, slower than the page. The browser moves the canvas
     * itself (a scroll timeline) and nothing is drawn meanwhile: a script that follows the page, or a drawing in
     * the middle of it, makes the scrolling stutter. Browsers without scroll timelines keep it in place.
     */
    const glides = drift && !still && 'ScrollTimeline' in window;
    const PACE = 0.3;
    /** Drawn below the edge, to be scrolled into view. */
    let reserve = 0;
    let scroller: Element | null = null;
    let ride: Animation | null = null;
    let scrolledAt = -1e9;
    /** How far the drawing has gone: it gets slower and never reaches its end, however long the page is. */
    const gone = (y: number): number => (reserve ? reserve * (1 - Math.exp((-Math.max(0, y) * PACE) / reserve)) : 0);
    const offset = (): number => (ride && scroller?.isConnected ? gone(scroller.scrollTop) : 0);
    function glide(): void {
      ride?.cancel();
      ride = null;
      if (!glides || !scroller || !reserve) return;
      // In px of the page, so it does not jump when the page grows.
      const far = (reserve / PACE) * 6;
      const steps = 48;
      const frames = Array.from({ length: steps + 1 }, (_, i) => ({ transform: `translateY(${-gone((far * i) / steps)}px)` }));
      const Timeline = (window as unknown as { ScrollTimeline: new (o: { source: Element; axis: string }) => AnimationTimeline }).ScrollTimeline;
      ride = canvas.animate(frames, { fill: 'both', timeline: new Timeline({ source: scroller, axis: 'y' }), rangeStart: '0px', rangeEnd: `${far}px` } as KeyframeAnimationOptions);
    }
    function follow(el: Element): void {
      if (el === scroller) return;
      scroller = el;
      glide();
    }
    /** The page itself, not a list or a drawer on it. */
    const isPage = (el: Element): boolean =>
      el === document.scrollingElement || (el.clientHeight >= host.clientHeight * 0.6 && el.clientWidth >= host.clientWidth * 0.6 && !el.closest('dialog, [role=dialog]'));
    function onScroll(e: Event): void {
      scrolledAt = performance.now();
      if (!glides) return;
      const el = e.target === document ? document.scrollingElement : (e.target as Element);
      if (el && el !== scroller && isPage(el)) follow(el);
    }
    /** Finds what scrolls before it does, or the first step would be a jump. */
    function onReach(e: Event): void {
      if (scroller?.isConnected && scroller !== document.scrollingElement) return;
      for (let el = e.target instanceof Element ? e.target : null; el; el = el.parentElement) {
        if (el.scrollHeight <= el.clientHeight + 1 || !isPage(el)) continue;
        if (el === document.scrollingElement || /auto|scroll/.test(getComputedStyle(el).overflowY)) return follow(el);
      }
    }
    let raf = 0;
    let last = 0;
    let t = 0;
    /*
     * Pointer in cell units. The raw position is only a target: the drawn one follows it with a
     * critically damped approach, presence fades in on movement and out after a pause, and the
     * velocity is smoothed too. Styles never see a jump.
     */
    const ptr: Pointer = { x: 0, y: 0, vx: 0, vy: 0, on: 0, pings: [] };
    let target = { x: 0, y: 0, inside: false, moved: -1e9 };
    let snapped = false;
    function local(e: PointerEvent): { x: number; y: number; inside: boolean } {
      const r = host.getBoundingClientRect();
      const x = (e.clientX - r.left) / cw, y = (e.clientY - r.top + offset()) / ch;
      return { x, y, inside: e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom };
    }
    function onMove(e: PointerEvent): void {
      const l = local(e);
      target = { ...l, moved: performance.now() };
      if (!snapped && l.inside) {
        ptr.x = l.x;
        ptr.y = l.y;
        snapped = true;
      }
    }
    function onDown(e: PointerEvent): void {
      const l = local(e);
      if (l.inside) ptr.pings.push({ x: l.x, y: l.y, t });
    }
    function onLeave(): void {
      target.inside = false;
    }
    function stepPointer(dt: number, now: number): void {
      const k = 1 - Math.exp(-dt * 9);
      const px = ptr.x, py = ptr.y;
      ptr.x += (target.x - ptr.x) * k;
      ptr.y += (target.y - ptr.y) * k;
      const kv = 1 - Math.exp(-dt * 6);
      ptr.vx += ((ptr.x - px) / Math.max(dt, 1e-3) - ptr.vx) * kv;
      ptr.vy += ((ptr.y - py) / Math.max(dt, 1e-3) - ptr.vy) * kv;
      const want = target.inside && now - target.moved < 2500 ? 1 : 0;
      ptr.on += (want - ptr.on) * (1 - Math.exp(-dt * (want ? 4 : 1.2)));
      while (ptr.pings.length && t - ptr.pings[0]!.t > 8) ptr.pings.shift();
    }

    function resize(): void {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      // The size in the layout: inside a scaled preview the one on the screen is smaller.
      reserve = glides ? Math.round(host.clientHeight * 0.5) : 0;
      const r = { width: host.clientWidth, height: host.clientHeight + reserve };
      ctx.font = `${cell}px ui-monospace, "JetBrains Mono", Menlo, monospace`;
      cw = ctx.measureText('M').width;
      ch = Math.round(cell * 1.18);
      cols = Math.max(1, Math.ceil(r.width / cw) + 1);
      rows = Math.max(1, Math.ceil(r.height / ch) + 1);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      canvas.style.width = `${r.width}px`;
      canvas.style.height = `${r.height}px`;
      seed = 7;
      state = style.init?.(cols, rows, rnd);
      glide();
    }

    function draw(): void {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cols * cw + cw, rows * ch + ch);
      ctx.font = `${cell}px ui-monospace, "JetBrains Mono", Menlo, monospace`;
      ctx.textBaseline = 'top';
      ctx.fillStyle = getComputedStyle(host).color; // follows the theme and a changed ink
      style.frame(
        (x, y, c, a = 1) => {
          if (c === ' ' || x < 0 || y < 0 || x >= cols || y >= rows) return;
          ctx.globalAlpha = Math.max(0, Math.min(1, a)) * strength;
          ctx.fillText(c, x * cw, y * ch);
        },
        cols,
        rows,
        t,
        state,
        rnd,
        ptr
      );
      ctx.globalAlpha = 1;
    }

    function loop(now: number): void {
      raf = requestAnimationFrame(loop);
      // While anything scrolls the browser gets all the time there is.
      if (!visible || now - last < (interactive ? 33 : 66) || now - scrolledAt < 200) return;
      const dt = last ? Math.min(0.2, (now - last) / 1000) : 0.066;
      last = now;
      t += dt * (speed ?? (variant === 'contours' ? 0.78 : 1));
      if (interactive) stepPointer(dt, now);
      draw();
    }

    resize();
    if (still) {
      t = 3;
      draw();
    } else raf = requestAnimationFrame(loop);

    const ro = new ResizeObserver(() => {
      resize();
      draw();
    });
    ro.observe(host);
    const REACH = ['pointerover', 'wheel', 'touchstart', 'keydown'];
    if (!still) window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    if (glides) for (const name of REACH) window.addEventListener(name, onReach, { capture: true, passive: true });
    if (interactive && !still) {
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerdown', onDown, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);
    }
    const io = new IntersectionObserver(([e]) => (visible = Boolean(e?.isIntersecting)));
    io.observe(host);
    return () => {
      cancelAnimationFrame(raf);
      ride?.cancel();
      window.removeEventListener('scroll', onScroll, { capture: true });
      for (const name of REACH) window.removeEventListener(name, onReach, { capture: true });
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      ro.disconnect();
      io.disconnect();
    };
  });
</script>

<div class="u-ascii-layer {className}" style:--ascii-ink={ink} bind:this={host} aria-hidden="true"><canvas bind:this={canvas}></canvas></div>

<style>
  .u-ascii-layer { position: absolute; inset: 0; overflow: hidden; color: var(--ascii-ink, var(--ink)); pointer-events: none; }
  canvas { display: block; }
</style>
