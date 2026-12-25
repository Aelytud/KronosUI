<script lang="ts" module>
  import { getContext } from 'svelte';

  export interface TopologyContext {
    register(id: string, rect: { x: number; y: number; w: number; h: number; tone?: string }): () => void;
    hover(id: string | null): void;
    /** 'lit' on the hovered path, 'dim' off it, '' when nothing is hovered. */
    mark(id: string): '' | 'lit' | 'dim';
    /** Order of the node's column, for the staggered entrance. */
    column(x: number): number;
    /** Moves the view just enough to show the whole node. */
    reveal(id: string): void;
  }
  const KEY = Symbol('kronos-topology');
  export function getTopologyContext(): TopologyContext | undefined {
    return getContext<TopologyContext | undefined>(KEY);
  }
</script>

<script lang="ts">
  import { setContext, untrack, type Snippet } from 'svelte';
  import { SvelteMap } from 'svelte/reactivity';
  import type { TopoLink, TopoZone } from '../platform/types.js';
  import { reducedMotion } from '../platform/motion.js';
  import Button from './Button.svelte';
  import Kbd from './Kbd.svelte';

  interface Props {
    width?: number;
    height?: number;
    links: TopoLink[];
    zones?: TopoZone[];
    legend?: Array<{ label: string; speed?: '10g' | '1g' | 'virtual'; state?: 'active' | 'idle' | 'degraded' }> | false;
    activeNodeId?: string | null;
    /** The view is fitted again when this changes (e.g. the site); defaults to the graph size. */
    fitKey?: string;
    /** Small overview of the whole graph with the visible area; drag it to pan. */
    minimap?: boolean;
    controls?: Snippet;
    /** Extra buttons after the built-in controls (e.g. expand all). */
    extraControls?: Snippet;
    /** Called for a press on the empty map and for Escape, to take the selection back. */
    onclear?: () => void;
    children?: Snippet;
  }

  let {
    width = 860,
    height = 380,
    links,
    zones = [],
    legend = [
      { label: '10 GbE', speed: '10g', state: 'active' },
      { label: '1 GbE', speed: '1g', state: 'active' },
      { label: 'Virtual', speed: 'virtual', state: 'idle' },
      { label: 'Degraded', speed: '1g', state: 'degraded' }
    ],
    activeNodeId = null,
    fitKey,
    minimap = true,
    controls,
    extraControls,
    onclear,
    children
  }: Props = $props();

  const MIN_ZOOM = 0.35;
  const MAX_ZOOM = 2.2;
  const R = 10; // corner radius of link elbows

  let viewportEl = $state<HTMLDivElement | null>(null);
  let vw = $state(0);
  let vh = $state(0);

  // The view is animated towards a target: wheel, buttons, fit and focus all glide, drag is direct.
  let zoom = $state(1);
  let panX = $state(0);
  let panY = $state(0);
  let target = { zoom: 1, panX: 0, panY: 0 };
  let raf = 0;
  function step(): void {
    const k = 0.22;
    zoom += (target.zoom - zoom) * k;
    panX += (target.panX - panX) * k;
    panY += (target.panY - panY) * k;
    const done = Math.abs(target.zoom - zoom) < 0.0005 && Math.abs(target.panX - panX) < 0.3 && Math.abs(target.panY - panY) < 0.3;
    if (done) {
      zoom = target.zoom;
      panX = target.panX;
      panY = target.panY;
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(step);
  }
  function go(next: Partial<typeof target>, instant = false): void {
    target = { ...target, ...next };
    if (instant || reducedMotion()) {
      cancelAnimationFrame(raf);
      raf = 0;
      zoom = target.zoom;
      panX = target.panX;
      panY = target.panY;
      return;
    }
    if (!raf) raf = requestAnimationFrame(step);
  }
  $effect(() => () => cancelAnimationFrame(raf));

  let panning = $state(false);
  let dragStart = { x: 0, y: 0, panX: 0, panY: 0, moved: false };
  let hoveredLink = $state<{ link: TopoLink; x: number; y: number } | null>(null);
  let fittedKey = '';
  let entered = $state(false);
  let showLegend = $state(false);

  /* ---------------------------------------------------------- node registry */
  const nodes = new SvelteMap<string, { x: number; y: number; w: number; h: number; tone?: string }>();
  let hoverId = $state<string | null>(null);
  const columns = $derived([...new Set([...nodes.values()].map((n) => Math.round(n.x)))].sort((a, b) => a - b));

  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(hoverTimer));
  /** Only a look at another node lets the rest step back; a selection alone leaves the map readable. */
  const isLooking = $derived(hoverId !== null && hoverId !== activeNodeId);

  // A node lights its way up to the root and its direct children.
  const lit = $derived.by(() => {
    const focus = hoverId ?? activeNodeId;
    if (!focus) return null;
    const ids = new Set<string>([focus]);
    const ls = new Set<TopoLink>();
    let cur: string | undefined = focus;
    const guard = new Set<string>();
    // A ghost link (leaf in a group frame) lights the frame's link instead.
    const addLink = (l: TopoLink) => {
      ls.add(l);
      if (l.ghost) {
        const frame = links.find((x) => x.to === `grp:${l.from}`);
        if (frame) ls.add(frame);
        ids.add(`grp:${l.from}`);
      }
    };
    while (cur && !guard.has(cur)) {
      guard.add(cur);
      const up = links.find((l) => l.to === cur);
      if (!up) break;
      addLink(up);
      ids.add(up.from);
      cur = up.from;
    }
    for (const l of links) {
      if (l.from === focus) {
        addLink(l);
        ids.add(l.to);
      }
    }
    return { ids, links: ls };
  });

  setContext<TopologyContext>(KEY, {
    register(id, rect) {
      nodes.set(id, rect);
      return () => nodes.delete(id);
    },
    hover(id) {
      // The pointer only passing over nodes on its way must not make the map flicker.
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => (hoverId = id), id === null ? 90 : 130);
    },
    mark(id) {
      if (!lit) return '';
      return lit.ids.has(id) ? 'lit' : isLooking ? 'dim' : '';
    },
    reveal,
    column(x) {
      const i = columns.indexOf(Math.round(x));
      return i < 0 ? 0 : i;
    }
  });

  function clampZoom(z: number): number {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
  }

  const PAD = { x: 48, top: 44, bottom: 72 };
  /** World units per minor grid cell; every fifth line is a major one. */
  const GRID = 16;

  /**
   * Fit the graph into the viewport. The automatic fit never shrinks text below
   * a readable size; a tall graph then starts at the top and is panned, as in UniFi.
   * The Fit button (`all`) shows everything regardless.
   */
  function fitView(all = false, instant = false): void {
    if (vw <= 0 || vh <= 0 || width <= 0 || height <= 0) return;
    touched = false;
    const availW = Math.max(120, vw - PAD.x);
    const availH = Math.max(120, vh - PAD.top - PAD.bottom);
    const fit = Math.min(1.1, availW / width, availH / height);
    // Show everything when that stays readable; only very large maps start zoomed in at the top.
    const z = clampZoom(all ? fit : Math.max(fit, Math.min(0.5, availW / width)));
    go(
      {
        zoom: z,
        panX: Math.round((vw - width * z) / 2),
        panY: height * z > availH ? PAD.top : Math.round(PAD.top + (availH - height * z) / 2)
      },
      instant
    );
  }

  /** The reader moved the map; from then on it is not fitted again on its own. */
  let touched = false;

  function reveal(id: string): void {
    const n = nodes.get(id);
    if (!n || vw <= 0 || vh <= 0) return;
    const z = target.zoom;
    /** How far a stretch has to move to lie inside; one that does not fit shows its beginning. */
    const shift = (at: number, size: number, from: number, to: number) => (at < from || size > to - from ? from - at : Math.min(0, to - (at + size)));
    // The chosen node brings its branch along, as long as all of it has room.
    const branch = id === activeNodeId && lit ? [...lit.ids].flatMap((k) => nodes.get(k) ?? []) : [n];
    const box = branch.reduce((a, c) => ({ x: Math.min(a.x, c.x), y: Math.min(a.y, c.y), r: Math.max(a.r, c.x + c.w), b: Math.max(a.b, c.y + c.h) }), { x: n.x, y: n.y, r: n.x + n.w, b: n.y + n.h });
    const isWide = (box.r - box.x) * z > vw - 48, isTall = (box.b - box.y) * z > vh - 88;
    const dx = isWide ? shift(n.x * z + target.panX, n.w * z, 24, vw - 24) : shift(box.x * z + target.panX, (box.r - box.x) * z, 24, vw - 24);
    const dy = isTall ? shift(n.y * z + target.panY, n.h * z, 24, vh - 64) : shift(box.y * z + target.panY, (box.b - box.y) * z, 24, vh - 64);
    if (dx || dy) go({ panX: target.panX + dx, panY: target.panY + dy });
  }

  /** Glides so a node sits in the middle of the view, zooming in to a readable size if needed. */
  export function focusNode(id: string, z?: number): void {
    const n = nodes.get(id);
    if (!n || vw <= 0) return;
    const nz = clampZoom(z ?? Math.max(target.zoom, 1));
    go({ zoom: nz, panX: vw / 2 - (n.x + n.w / 2) * nz, panY: (vh - PAD.bottom + PAD.top) / 2 - (n.y + n.h / 2) * nz });
  }
  export function fit(): void {
    fitView(true);
  }

  // Auto-fit once the viewport is measured and whenever the graph dimensions change (e.g. site switch).
  $effect(() => {
    const key = fitKey ?? `${width}x${height}`;
    if (vw <= 0 || vh <= 0) return;
    if (key !== fittedKey) {
      const first = fittedKey === '';
      fittedKey = key;
      untrack(() => fitView(false, first));
      if (first) requestAnimationFrame(() => (entered = true));
    }
  });

  // A panel beside the map takes room away or gives it back: a map nobody moved is
  // fitted to it again, and the chosen node stays in sight.
  $effect(() => {
    void vw;
    void vh;
    const id = activeNodeId;
    untrack(() => {
      if (fittedKey === '') return;
      if (!touched) fitView();
      if (id) reveal(id);
    });
  });

  function zoomBy(factor: number, cx = vw / 2, cy = vh / 2): void {
    const prev = target.zoom;
    const next = clampZoom(prev * factor);
    if (next === prev) return;
    touched = true;
    const ratio = next / prev;
    go({ zoom: next, panX: cx - (cx - target.panX) * ratio, panY: cy - (cy - target.panY) * ratio });
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.button !== 0) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest('button, a, input, .u-node, .u-topo-controls, .u-topo-legend, .u-topo-mini')) return;
    panning = true;
    cancelAnimationFrame(raf);
    raf = 0;
    target = { zoom, panX, panY };
    dragStart = { x: e.clientX, y: e.clientY, panX, panY, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: PointerEvent): void {
    if (!panning) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) dragStart.moved = touched = true;
    go({ panX: dragStart.panX + dx, panY: dragStart.panY + dy }, true);
  }
  function onPointerUp(e: PointerEvent): void {
    if (!panning) return;
    panning = false;
    if (!dragStart.moved && e.type === 'pointerup') onclear?.();
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* capture already released */
    }
  }

  // Pinch and ctrl+wheel zoom at the pointer; a trackpad's two-finger scroll pans;
  // a mouse wheel (big line steps) zooms, as people expect from a map.
  function onWheel(e: WheelEvent): void {
    e.preventDefault();
    if (!viewportEl) return;
    const rect = viewportEl.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const mouseWheel = e.deltaMode === 1 || (Math.abs(e.deltaY) >= 50 && e.deltaX === 0 && Number.isInteger(e.deltaY));
    if (e.ctrlKey || e.metaKey || mouseWheel) {
      const factor = Math.exp(-e.deltaY * (e.ctrlKey && !mouseWheel ? 0.01 : 0.0016));
      zoomBy(factor, cx, cy);
    } else {
      touched = true;
      go({ panX: target.panX - e.deltaX, panY: target.panY - e.deltaY }, true);
    }
  }
  $effect(() => {
    const el = viewportEl;
    if (!el) return;
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  function onKey(e: KeyboardEvent): void {
    if ((e.target as HTMLElement).closest('input, textarea')) return;
    const s = 80;
    const k = e.key;
    if (k === '+' || k === '=') zoomBy(1.25);
    else if (k === '-' || k === '_') zoomBy(0.8);
    else if (k === '0') zoomBy(1 / target.zoom);
    else if (k === 'f' || k === 'F') fitView(true);
    else if (k === 'ArrowLeft') go({ panX: target.panX + s });
    else if (k === 'ArrowRight') go({ panX: target.panX - s });
    else if (k === 'ArrowUp') go({ panY: target.panY + s });
    else if (k === 'ArrowDown') go({ panY: target.panY - s });
    else if (k === 'Escape' && activeNodeId && onclear) onclear();
    else return;
    if (k.startsWith('Arrow')) touched = true;
    e.preventDefault();
  }

  /* -------------------------------------------------------------- links */
  // Orthogonal polyline with rounded corners: each bend becomes a quarter arc.
  function linkPath(pts: [number, number][]): string {
    if (pts.length < 2) return '';
    let d = `M${pts[0]![0]},${pts[0]![1]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [px, py] = pts[i - 1]!;
      const [x, y] = pts[i]!;
      const [nx, ny] = pts[i + 1]!;
      const inLen = Math.hypot(x - px, y - py);
      const outLen = Math.hypot(nx - x, ny - y);
      const r = Math.min(R, inLen / 2, outLen / 2);
      if (r < 0.5) {
        // Same commands as a bend, so the path can glide between layouts.
        d += ` L${x},${y} Q${x},${y} ${x},${y}`;
        continue;
      }
      const ax = x - ((x - px) / inLen) * r;
      const ay = y - ((y - py) / inLen) * r;
      const bx = x + ((nx - x) / outLen) * r;
      const by = y + ((ny - y) / outLen) * r;
      d += ` L${ax},${ay} Q${x},${y} ${bx},${by}`;
    }
    const last = pts.at(-1)!;
    return d + ` L${last[0]},${last[1]}`;
  }
  function pathLength(pts: [number, number][]): number {
    let n = 0;
    for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    return n;
  }
  function midpoint(pts: [number, number][]): [number, number] {
    if (pts.length === 0) return [0, 0];
    // The middle of the last straight run reads best for a left-to-right tree.
    const a = pts.at(-2) ?? pts[0]!;
    const b = pts.at(-1)!;
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  }

  function linkState(link: TopoLink): '' | 'is-hot' | 'is-dim' {
    if (hoveredLink?.link === link) return 'is-hot';
    if (!lit) return '';
    return lit.links.has(link) ? 'is-hot' : isLooking ? 'is-dim' : '';
  }

  /* ------------------------------------------------------------- minimap */
  const MINI_W = 168;
  const miniScale = $derived(Math.min(MINI_W / Math.max(1, width), 96 / Math.max(1, height)));
  const miniH = $derived(Math.max(40, height * miniScale));
  const miniView = $derived({
    x: (-panX / zoom) * miniScale,
    y: (-panY / zoom) * miniScale,
    w: (vw / zoom) * miniScale,
    h: (vh / zoom) * miniScale
  });
  let miniDrag = false;
  function miniPan(e: PointerEvent): void {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    touched = true;
    const wx = (e.clientX - r.left - 6) / miniScale;
    const wy = (e.clientY - r.top - 6) / miniScale;
    go({ panX: vw / 2 - wx * target.zoom, panY: vh / 2 - wy * target.zoom }, miniDrag);
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
  bind:this={viewportEl}
  bind:clientWidth={vw}
  bind:clientHeight={vh}
  class={['u-topo-viewport', panning ? 'is-panning' : '', entered ? 'is-entered' : ''].filter(Boolean).join(' ')}
  style:--gx="{panX}px"
  style:--gy="{panY}px"
  style:--gs="{GRID * zoom}px"
  style:--gm="{GRID * 5 * zoom}px"
  style:--gminor={Math.max(0, Math.min(1, (zoom - 0.35) / 0.35))}
  role="application"
  aria-label="Map. Drag to pan, scroll to zoom, F to fit."
  tabindex="0"
  onpointerdown={onPointerDown}
  onpointermove={onPointerMove}
  onpointerup={onPointerUp}
  onpointercancel={onPointerUp}
  onkeydown={onKey}
  ondblclick={(e) => {
    if (!(e.target as HTMLElement).closest('.u-node, .u-topo-controls, .u-topo-legend, .u-topo-mini')) fitView(true);
  }}
>
  <div
    class="u-topo u-topo-world"
    style:width="{width}px"
    style:height="{height}px"
    style:transform="translate3d({panX}px, {panY}px, 0) scale({zoom})"
    style:transform-origin="0 0"
  >
    {#each zones as zone}
      <div class={['u-zone', zone.id && lit ? (lit.ids.has(zone.id) ? 'is-lit' : isLooking ? 'is-dim' : '') : ''].filter(Boolean).join(' ')} style:left="{zone.x}px" style:top="{zone.y}px" style:width="{zone.w}px" style:height="{zone.h}px">
        <span class="u-zone-label">{zone.label}</span>
      </div>
    {/each}

    <svg class="u-topo-links" {width} {height} viewBox="0 0 {width} {height}">
      {#each links.filter((l) => !l.ghost) as link, li (link.from + '>' + link.to)}
        {@const d = linkPath(link.points)}
        {@const len = pathLength(link.points)}
        {@const st = linkState(link)}
        {@const labelPos = link.labelAt ?? midpoint(link.points)}
        {@const flow = Math.max(0.08, Math.min(1, link.flow ?? 0.5))}
        {@const end = link.points.at(-1)!}
        {@const pd = `path('${d}')`}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <g
          class={['u-link', link.speed ? `is-${link.speed}` : '', link.state ? `is-${link.state}` : '', st].filter(Boolean).join(' ')}
          style:--len={len}
          style:--col={Math.round(link.points[0]![0] / 200)}
          style:--li={li}
          style:--flow-dur="{(2.6 - flow * 2).toFixed(2)}s"
          onmouseenter={() => (hoveredLink = { link, x: labelPos[0], y: labelPos[1] })}
          onmouseleave={() => (hoveredLink = null)}
        >
          <path class="u-link-base" style:d={pd} />
          {#if link.state !== 'idle' && (link.flow ?? 1) > 0}
            <path class="u-link-flow" style:d={pd} />
            {#if link.state === 'active' && flow > 0.3}<path class="u-link-flow is-lead" style:d={pd} />{/if}
          {/if}
          <path class="u-link-arrow" style:d={`path('M${end[0] - 6},${end[1] - 3.5} L${end[0] - 0.5},${end[1]} L${end[0] - 6},${end[1] + 3.5}')`} />
          <path class="u-link-hit" style:d={pd} />
          {#if link.label}
            <text class="u-link-label" x={labelPos[0]} y={labelPos[1] - 6} text-anchor="middle">{link.label}</text>
          {/if}
        </g>
      {/each}
    </svg>

    {@render children?.()}

    {#if hoveredLink}
      <div class="u-topo-tip" style:left="{hoveredLink.x}px" style:top="{Math.max(8, hoveredLink.y - 58)}px">
        <div class="u-tip-title">{#if hoveredLink.link.title}{hoveredLink.link.title}{:else}{hoveredLink.link.from} <span aria-hidden="true">──▶</span> {hoveredLink.link.to}{/if}</div>
        <div class="u-topo-tip-main">
          {hoveredLink.link.note
            ? hoveredLink.link.note
            : hoveredLink.link.ports
            ? `${hoveredLink.link.ports[0]} ↔ ${hoveredLink.link.ports[1]}`
            : hoveredLink.link.speed === '10g'
              ? '10 GbE'
              : hoveredLink.link.speed === '1g'
                ? '1 GbE'
                : hoveredLink.link.speed === 'virtual'
                  ? 'Virtual or wireless'
                  : 'Link'}
        </div>
        {#if hoveredLink.link.rate}<div class="u-topo-tip-rate">{hoveredLink.link.rate}</div>{/if}
      </div>
    {/if}
  </div>

  <div class="u-topo-controls">
    {#if controls}
      {@render controls()}
    {:else}
      <Button size="sm" variant="ghost" icon="minus" label="Zoom out" onclick={() => zoomBy(0.8)} />
      <button type="button" class="u-zoom" title="Reset to 100 %" onclick={() => zoomBy(1 / target.zoom)}>{Math.round(zoom * 100)}%</button>
      <Button size="sm" variant="ghost" icon="plus" label="Zoom in" onclick={() => zoomBy(1.25)} />
      <span class="u-topo-sep" aria-hidden="true"></span>
      <Button size="sm" variant="ghost" onclick={() => fitView(true)}>Fit <Kbd>F</Kbd></Button>
    {/if}
    {#if legend !== false}
      <span class="u-topo-sep" aria-hidden="true"></span>
      <Button size="sm" variant="ghost" class={showLegend ? 'is-pressed' : ''} aria-expanded={showLegend} onclick={() => (showLegend = !showLegend)}>Legend</Button>
    {/if}
    {#if extraControls}
      <span class="u-topo-sep" aria-hidden="true"></span>
      {@render extraControls()}
    {/if}
  </div>

  {#if minimap && nodes.size > 0 && vw > 640 && (width * zoom > vw - 24 || height * zoom > vh - 24)}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="u-topo-mini"
      style:width="{MINI_W + 12}px"
      style:height="{miniH + 12}px"
      aria-hidden="true"
      onpointerdown={(e) => {
        miniDrag = false;
        miniPan(e);
        miniDrag = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onpointermove={(e) => {
        if (miniDrag && e.buttons & 1) miniPan(e);
      }}
      onpointerup={() => (miniDrag = false)}
    >
      <svg width={MINI_W} height={miniH}>
        {#each links.filter((l) => !l.ghost) as l (l.from + '>' + l.to)}
          <polyline
            points={l.points.map(([x, y]) => `${x * miniScale},${y * miniScale}`).join(' ')}
            class={['u-mini-link', l.state === 'degraded' ? 'is-bad' : '', lit?.links.has(l) ? 'is-lit' : ''].filter(Boolean).join(' ')}
          />
        {/each}
        {#each [...nodes] as [id, n] (id)}
          <rect
            x={n.x * miniScale}
            y={n.y * miniScale}
            width={Math.max(2, n.w * miniScale)}
            height={Math.max(2, n.h * miniScale)}
            rx="1.5"
            class={['u-mini-node', n.tone ? `is-${n.tone}` : '', lit?.ids.has(id) ? 'is-lit' : ''].filter(Boolean).join(' ')}
          />
        {/each}
        <rect class="u-mini-view" x={miniView.x} y={miniView.y} width={miniView.w} height={miniView.h} rx="3" />
      </svg>
    </div>
  {/if}

  {#if legend !== false && showLegend}
    <div class="u-topo-legend">
      {#each legend as item}
        <span class="u-topo-key">
          <svg width="20" height="8" viewBox="0 0 20 8">
            <line
              x1="0"
              y1="4"
              x2="20"
              y2="4"
              stroke={item.state === 'degraded' ? 'var(--warning)' : 'var(--control-border)'}
              stroke-width={item.speed === '10g' ? 2.5 : 1.5}
              stroke-dasharray={item.speed === 'virtual' ? '2 3' : undefined}
            />
          </svg>
          <span>{item.label}</span>
        </span>
      {/each}
    </div>
  {/if}
</div>
