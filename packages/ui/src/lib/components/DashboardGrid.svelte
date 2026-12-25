<script lang="ts" module>
  /** One card on the grid. `w`/`h` are grid units: columns and rows. */
  export interface DashboardItem {
    id: string;
    w?: number;
    h?: number;
    minW?: number;
    minH?: number;
    maxW?: number;
    maxH?: number;
    /** Place on a `free` grid; without one the card takes the first free place. */
    x?: number;
    y?: number;
    /** Place in the single column of a phone, where it was changed there. */
    order?: number;
    /** The card is as high as what it holds; only its width can be changed. */
    auto?: boolean;
  }

  export interface DashboardGridLabels {
    /** Accessible description of an item while editing. */
    handle: string;
    remove: string;
    edit: string;
    duplicate: string;
    resize: string;
    moved: (name: string, position: number, total: number) => string;
    /** On a free grid; column and row count from 1. */
    placed: (name: string, column: number, row: number) => string;
    resized: (name: string, w: number, h: number) => string;
    removed: (name: string) => string;
  }

  const DEFAULT_LABELS: DashboardGridLabels = {
    handle: 'Drag to move. Arrow keys move, Shift + arrow keys resize, Delete removes.',
    remove: 'Remove',
    edit: 'Set up',
    duplicate: 'Duplicate',
    resize: 'Resize',
    moved: (n, p, t) => `${n} moved to position ${p} of ${t}`,
    placed: (n, c, r) => `${n} moved to column ${c}, row ${r}`,
    resized: (n, w, h) => `${n} resized to ${w} by ${h}`,
    removed: (n) => `${n} removed`
  };
</script>

<script lang="ts" generics="T extends DashboardItem">
  import type { Snippet } from 'svelte';
  import { tick } from 'svelte';
  import { placeCards, readingOrder, type GridSlot } from '../platform/grid.js';
  import { reducedMotion } from '../platform/motion.js';
  import Icon from './Icon.svelte';

  interface Props {
    items: T[];
    /** Grid columns on wide screens. Item widths are in these units. */
    columns?: number;
    /** Height of one row unit in px. */
    rowHeight?: number;
    /** Gap between cards in px. */
    gap?: number;
    /** Below this container width every card takes the full width. */
    stackBelow?: number;
    /**
     * Every card has a place of its own (`x`, `y`) and stays there, the others make room. Without
     * it the cards follow each other in the order of `items`.
     */
    free?: boolean;
    /** On a free grid cards move up into empty space. Switched off, holes stay as they are left. */
    gravity?: boolean;
    editing?: boolean;
    /** Accessible name of an item (defaults to its id). */
    name?: (item: T) => string;
    /** Called after each finished move, resize or removal with the new list. */
    onchange?: (items: T[]) => void;
    /** Shows a remove control in edit mode. The item is taken out of `items` either way. */
    onremove?: (item: T) => void;
    /** Shows a button in edit mode that opens the settings of a card. */
    onedit?: (item: T) => void;
    /** Shows a button in edit mode that makes a copy; the key D does the same. The page adds the copy. */
    onduplicate?: (item: T) => void;
    /** Cards without settings get no such button. */
    editable?: (item: T) => boolean;
    /** Cards that exist only once get no copy button. */
    copyable?: (item: T) => boolean;
    labels?: Partial<DashboardGridLabels>;
    item: Snippet<[T, { editing: boolean; w: number; h: number; stacked: boolean }]>;
    class?: string;
  }

  let {
    items = $bindable([]),
    columns = 12,
    rowHeight = 56,
    gap = 16,
    stackBelow = 720,
    free = false,
    gravity = true,
    editing = false,
    name = (it: T) => it.id,
    onchange,
    onremove,
    onedit,
    onduplicate,
    editable = () => true,
    copyable = () => true,
    labels: labelOverrides = {},
    item: renderItem,
    class: className = ''
  }: Props = $props();

  const labels = $derived({ ...DEFAULT_LABELS, ...labelOverrides });
  const uid = $props.id();
  const hintId = `${uid}-hint`;

  const hint = $derived(onduplicate ? `${labels.handle} D makes a copy.` : labels.handle);

  let gridEl = $state<HTMLDivElement | null>(null);
  let width = $state(0);
  let announcement = $state('');

  const stacked = $derived(width > 0 && width < stackBelow);
  const cols = $derived(stacked ? 1 : columns);

  function clamp(v: number, lo: number, hi: number): number {
    return Math.max(lo, Math.min(hi, v));
  }
  function sizeOf(it: T): { w: number; h: number } {
    const w = clamp(it.w ?? Math.min(4, columns), it.minW ?? 1, Math.min(it.maxW ?? columns, columns));
    const h = it.auto ? (measured[it.id] ?? it.h ?? 3) : clamp(it.h ?? 3, it.minH ?? 1, it.maxH ?? 24);
    return { w, h };
  }

  /** Rows that cards with `auto` need for what they hold. */
  let measured = $state<Record<string, number>>({});
  function measure(node: HTMLElement, id: string) {
    const ro = new ResizeObserver(() => {
      const px = node.offsetHeight;
      if (px > 0) measured[id] = Math.max(1, Math.ceil((px + gap) / (rowHeight + gap)));
    });
    ro.observe(node);
    return { destroy: () => ro.disconnect() };
  }

  type Slot = GridSlot;

  /**
   * Dense packing, the same rule as CSS `grid-auto-flow: dense`: each card takes the
   * first free spot scanning rows top to bottom, left to right. Computed here instead of
   * by the browser so a drag can try a reorder before making it.
   */
  function pack(list: T[], colCount: number): Map<string, Slot> {
    const taken: boolean[][] = [];
    const free = (x: number, y: number, w: number, h: number) => {
      for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) if (taken[r]?.[c]) return false;
      return true;
    };
    const out = new Map<string, Slot>();
    for (const it of list) {
      const s = sizeOf(it);
      const w = Math.min(s.w, colCount);
      let y = 0;
      let placed = false;
      while (!placed) {
        for (let x = 0; x + w <= colCount; x++) {
          if (!free(x, y, w, s.h)) continue;
          for (let r = y; r < y + s.h; r++) {
            const line = (taken[r] ??= []);
            for (let c = x; c < x + w; c++) line[c] = true;
          }
          out.set(it.id, { x, y, w, h: s.h });
          placed = true;
          break;
        }
        y++;
      }
    }
    return out;
  }

  let drag = $state<{
    id: string;
    pointer: number;
    startX: number;
    startY: number;
    grabX: number;
    grabY: number;
    active: boolean;
    radius: string;
    px: number;
    py: number;
    /** Last place of the pointer in the window, for when the page scrolls under it. */
    cx: number;
    cy: number;
  } | null>(null);
  let resize = $state<{ id: string; pointer: number; startX: number; startY: number; w: number; h: number } | null>(
    null
  );
  const moving = $derived(Boolean(drag?.active) || resize !== null);
  /** The layout while a card is dragged or resized. */
  let trial = $state.raw<Map<string, Slot> | null>(null);

  const isFree = $derived(free && !stacked);
  /** The single column reads the free grid from the top, until someone sorts it there. */
  const inColumn = (list: T[]): T[] => list.toSorted((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || readingOrder(a, b) || 0);
  /** Cards in the order in which they are read; it holds still while one of them is moving. */
  const ordered = $derived(!free || moving ? items : stacked ? inColumn(items) : items.toSorted((a, b) => readingOrder(a, b)));
  const place = (list: T[], first?: string) => placeCards(list.map((it) => ({ id: it.id, x: it.x, y: it.y, ...sizeOf(it) })), columns, { gravity, first });

  const layout = $derived(isFree ? (trial ?? place(items)) : pack(ordered, cols));
  const totalRows = $derived(Math.max(0, ...[...layout.values()].map((r) => r.y + r.h)));

  function unit(): { col: number; row: number } {
    return { col: (width - gap * (cols - 1)) / cols + gap, row: rowHeight + gap };
  }

  $effect(() => {
    if (!gridEl) return;
    const ro = new ResizeObserver((entries) => {
      width = entries[0]?.contentRect.width ?? 0;
    });
    ro.observe(gridEl);
    return () => ro.disconnect();
  });

  // ---------- FLIP: cards glide to their new slot after a reorder or resize ----------
  function cellEls(): HTMLElement[] {
    return gridEl ? [...gridEl.querySelectorAll<HTMLElement>(':scope > .u-dgrid-cell')] : [];
  }
  function snapshot(): Map<string, DOMRect> {
    const map = new Map<string, DOMRect>();
    for (const el of cellEls()) {
      if (el.dataset.id) map.set(el.dataset.id, el.getBoundingClientRect());
    }
    return map;
  }
  async function animateFrom(before: Map<string, DOMRect>, skip?: string): Promise<void> {
    await tick();
    if (reducedMotion()) return;
    for (const el of cellEls()) {
      const id = el.dataset.id;
      if (!id || id === skip) continue;
      const prev = before.get(id);
      if (!prev) continue;
      const now = el.getBoundingClientRect();
      const dx = prev.left - now.left;
      const dy = prev.top - now.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
        duration: 220,
        easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
      });
    }
  }

  function commit(): void {
    onchange?.(items);
  }

  // ---------- Free grid: a move is tried on the layout it began with, so nothing drifts ----------
  let base: T[] = [];
  /** Writes down where everything stands. */
  const settled = (list: T[], at: Map<string, Slot>): T[] => list.map((it) => {
    const s = at.get(it.id);
    if (!s || (it.x === s.x && it.y === s.y && (!it.auto || it.h === s.h))) return it;
    return { ...it, x: s.x, y: s.y, ...(it.auto ? { h: s.h } : {}) };
  });
  function begin(): void {
    base = isFree ? settled(items, layout) : free ? ordered : items;
    if (free) items = base;
  }
  /** Tries a place or size for one card. */
  function attempt(id: string, to: { x?: number; y?: number; w?: number; h?: number }): void {
    const list = base.map((it) => (it.id === id ? { ...it, ...to } : it));
    const next = place(list, id);
    const now = trial ?? layout;
    if ([...next].every(([k, s]) => { const o = now.get(k); return o && o.x === s.x && o.y === s.y && o.w === s.w && o.h === s.h; })) return;
    const before = snapshot();
    trial = next;
    items = list;
    void animateFrom(before, id);
  }
  function finish(): void {
    if (trial) items = settled(items, trial);
    trial = null;
    if (free && stacked) items = items.map((it, order) => (it.order === order ? it : { ...it, order }));
    commit();
  }
  /** Escape: everything goes back to where it was. */
  function cancel(): void {
    const before = snapshot();
    items = base;
    trial = null;
    drag = null;
    resize = null;
    void animateFrom(before);
  }

  function moveTo(from: number, to: number): void {
    if (from === to || to < 0 || to >= items.length) return;
    const copy = [...items];
    const [it] = copy.splice(from, 1);
    if (!it) return;
    copy.splice(to, 0, it);
    items = copy;
  }

  function setSize(id: string, w: number, h: number): void {
    items = items.map((it) => {
      if (it.id !== id) return it;
      const nw = clamp(w, it.minW ?? 1, Math.min(it.maxW ?? columns, columns));
      const nh = it.auto ? sizeOf(it).h : clamp(h, it.minH ?? 1, it.maxH ?? 24);
      return nw === sizeOf(it).w && nh === sizeOf(it).h ? it : { ...it, w: nw, h: nh };
    });
  }

  function remove(id: string): void {
    const it = items.find((x) => x.id === id);
    if (!it) return;
    const before = snapshot();
    items = items.filter((x) => x.id !== id);
    announcement = labels.removed(name(it));
    onremove?.(it);
    commit();
    void animateFrom(before);
  }

  // ---------- Pointer: move ----------

  function inside(r: Slot | undefined, c: number, row: number): boolean {
    return !!r && c >= r.x && c < r.x + r.w && row >= r.y && row < r.y + r.h;
  }

  function reordered(from: number, to: number): T[] {
    const copy = [...items];
    const [it] = copy.splice(from, 1);
    if (it) copy.splice(to, 0, it);
    return copy;
  }

  /** Offset of the dragged card from its slot, so it stays under the pointer. */
  function dragOffset(): { dx: number; dy: number } | null {
    if (!drag?.active) return null;
    const slot = layout.get(drag.id);
    if (!slot) return null;
    const u = unit();
    return { dx: drag.px - drag.grabX - slot.x * u.col, dy: drag.py - drag.grabY - slot.y * u.row };
  }

  function onMoveDown(e: PointerEvent, id: string): void {
    if (!editing || e.button !== 0 || !gridEl) return;
    // A finger on a card scrolls the page; only the tab on its edge moves it.
    if (e.pointerType === 'touch' && !(e.target as HTMLElement).closest('.u-dgrid-tab')) return;
    const el = (e.currentTarget as HTMLElement).closest<HTMLElement>('.u-dgrid-cell');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gr = gridEl.getBoundingClientRect();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag = {
      id,
      pointer: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      grabX: e.clientX - r.left,
      grabY: e.clientY - r.top,
      active: false,
      radius: getComputedStyle(e.currentTarget as HTMLElement).borderRadius,
      px: e.clientX - gr.left,
      py: e.clientY - gr.top,
      cx: e.clientX,
      cy: e.clientY
    };
  }

  function onMoveMove(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.pointer || !gridEl) return;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 4) return;
      begin();
      drag.active = true;
      scrollFrame = requestAnimationFrame(scrollAtEdge);
    }
    drag.cx = e.clientX;
    drag.cy = e.clientY;
    follow();
  }

  /** Close to the upper or lower edge the page scrolls along. */
  let scrollFrame = 0;
  $effect(() => () => cancelAnimationFrame(scrollFrame));
  function scrollAtEdge(): void {
    if (!drag?.active || !gridEl) return;
    const EDGE = 72;
    let box: HTMLElement | null = gridEl.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    const r = box?.getBoundingClientRect();
    const top = Math.max(0, r?.top ?? 0), bottom = Math.min(window.innerHeight, r?.bottom ?? window.innerHeight);
    const by = drag.cy < top + EDGE ? drag.cy - top - EDGE : drag.cy > bottom - EDGE ? drag.cy - bottom + EDGE : 0;
    if (by) {
      (box ?? document.scrollingElement)?.scrollBy(0, clamp(by * 0.22, -18, 18));
      follow();
    }
    scrollFrame = requestAnimationFrame(scrollAtEdge);
  }

  function follow(): void {
    if (!drag || !gridEl) return;
    const gr = gridEl.getBoundingClientRect();
    drag.px = drag.cx - gr.left;
    drag.py = drag.cy - gr.top;

    const id = drag.id;
    const u = unit();
    if (isFree) {
      const x = clamp(Math.round((drag.px - drag.grabX) / u.col), 0, columns - (layout.get(id)?.w ?? 1));
      attempt(id, { x, y: Math.max(0, Math.round((drag.py - drag.grabY) / u.row)) });
      return;
    }
    const c = Math.floor(drag.px / u.col);
    const row = Math.floor(drag.py / u.row);
    if (inside(layout.get(id), c, row)) return;

    // Try every position; take the nearest one that puts this card under the pointer.
    // A reorder that would not is never made, so cards cannot flip back and forth.
    const from = items.findIndex((x) => x.id === id);
    let best = -1;
    for (let i = 0; i < items.length; i++) {
      if (i === from) continue;
      if (!inside(pack(reordered(from, i), cols).get(id), c, row)) continue;
      if (best < 0 || Math.abs(i - from) < Math.abs(best - from)) best = i;
    }
    if (best < 0 && row >= totalRows && c >= 0 && c < cols) best = items.length - 1;
    if (best >= 0 && best !== from) {
      const before = snapshot();
      moveTo(from, best);
      void animateFrom(before, id);
    }
  }

  function onMoveUp(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.pointer) return;
    const wasActive = drag.active;
    const id = drag.id;
    const off = dragOffset();
    drag = null;
    if (!wasActive) return;
    const el = cellEls().find((c) => c.dataset.id === id);
    if (el && off && !reducedMotion()) {
      el.animate([{ transform: `translate(${off.dx}px, ${off.dy}px)` }, { transform: 'none' }], {
        duration: 180,
        easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
      });
    }
    const it = items.find((x) => x.id === id);
    finish();
    if (it) announcement = said(it);
  }
  function said(it: T): string {
    const s = layout.get(it.id);
    return isFree && s ? labels.placed(name(it), s.x + 1, s.y + 1) : labels.moved(name(it), ordered.findIndex((x) => x.id === it.id) + 1, items.length);
  }

  // ---------- Pointer: resize ----------

  function onResizeDown(e: PointerEvent, it: T): void {
    if (!editing || e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    begin();
    const s = sizeOf(it);
    resize = { id: it.id, pointer: e.pointerId, startX: e.clientX, startY: e.clientY, w: s.w, h: s.h };
  }

  function onResizeMove(e: PointerEvent): void {
    if (!resize || e.pointerId !== resize.pointer) return;
    const u = unit();
    const w = stacked ? resize.w : resize.w + Math.round((e.clientX - resize.startX) / u.col);
    const h = resize.h + Math.round((e.clientY - resize.startY) / u.row);
    if (isFree) {
      const it = base.find((x) => x.id === resize?.id);
      const room = columns - (layout.get(resize.id)?.x ?? 0);
      if (it) attempt(it.id, { w: clamp(w, it.minW ?? 1, Math.min(it.maxW ?? columns, room)), ...(it.auto ? {} : { h: clamp(h, it.minH ?? 1, it.maxH ?? 24) }) });
      return;
    }
    const before = snapshot();
    setSize(resize.id, w, h);
    void animateFrom(before, resize.id);
  }

  function onResizeUp(e: PointerEvent): void {
    if (!resize || e.pointerId !== resize.pointer) return;
    const it = items.find((x) => x.id === resize?.id);
    resize = null;
    if (it) {
      const s = sizeOf(it);
      announcement = labels.resized(name(it), s.w, s.h);
    }
    finish();
  }

  // ---------- Keyboard ----------
  function nudge(e: KeyboardEvent, id: string): void {
    const dx = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const dy = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    begin();
    const it = base.find((x) => x.id === id);
    const slot = layout.get(id);
    if (!it || !slot) return;
    if (e.shiftKey) {
      const w = clamp(slot.w + dx, it.minW ?? 1, Math.min(it.maxW ?? columns, isFree ? columns - slot.x : columns));
      const h = it.auto ? slot.h : clamp(slot.h + dy, it.minH ?? 1, it.maxH ?? 24);
      if (isFree) attempt(id, { w, h });
      else setSize(id, stacked ? sizeOf(it).w : w, h);
      announcement = labels.resized(name(it), w, h);
    } else if (!isFree) {
      const at = base.indexOf(it);
      const before = snapshot();
      moveTo(at, e.key === 'Home' ? 0 : e.key === 'End' ? base.length - 1 : at + (dx || dy));
      void animateFrom(before);
    } else if (dx) attempt(id, { x: clamp(slot.x + dx, 0, columns - slot.w) });
    else {
      // Next to a tall card one row changes nothing yet: go on until the card really moves.
      const step = e.key === 'Home' || e.key === 'ArrowUp' ? -1 : 1;
      const far = e.key === 'Home' || e.key === 'End';
      for (let y = far ? (step < 0 ? 0 : totalRows) : slot.y + step; y >= 0 && y <= totalRows + 1; y += step) {
        attempt(id, { y });
        const now = layout.get(id);
        if (far || (now && now.y !== slot.y)) break;
      }
    }
    finish();
    const now = items.find((x) => x.id === id);
    if (now && !e.shiftKey) announcement = said(now);
    void tick().then(() => {
      focusHandle(id);
      document.activeElement?.scrollIntoView({ block: 'nearest' });
    });
  }
  function onWindowKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !moving) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    cancel();
  }

  async function onKey(e: KeyboardEvent, it: T): Promise<void> {
    if (!editing) return;
    if (free && e.key.startsWith('Arrow') || free && (e.key === 'Home' || e.key === 'End')) {
      e.preventDefault();
      nudge(e, it.id);
      return;
    }
    const idx = ordered.indexOf(it);
    const s = sizeOf(it);
    const before = snapshot();
    let handled = true;
    if (e.shiftKey && e.key === 'ArrowRight') setSize(it.id, s.w + 1, s.h);
    else if (e.shiftKey && e.key === 'ArrowLeft') setSize(it.id, s.w - 1, s.h);
    else if (e.shiftKey && e.key === 'ArrowDown') setSize(it.id, s.w, s.h + 1);
    else if (e.shiftKey && e.key === 'ArrowUp') setSize(it.id, s.w, s.h - 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') moveTo(idx, idx - 1);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') moveTo(idx, idx + 1);
    else if (e.key === 'Home') moveTo(idx, 0);
    else if (e.key === 'End') moveTo(idx, items.length - 1);
    else if ((e.key === 'Delete' || e.key === 'Backspace') && onremove) {
      e.preventDefault();
      const next = ordered[idx + 1] ?? ordered[idx - 1];
      remove(it.id);
      await tick();
      if (next) focusHandle(next.id);
      return;
    } else if (e.key.toLowerCase() === 'd' && onduplicate && copyable(it) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      onduplicate(it);
      return;
    } else handled = false;
    if (!handled) return;
    e.preventDefault();
    const now = items.find((x) => x.id === it.id);
    if (!now) return;
    const ns = sizeOf(now);
    announcement = e.shiftKey
      ? labels.resized(name(now), ns.w, ns.h)
      : labels.moved(name(now), items.indexOf(now) + 1, items.length);
    commit();
    await animateFrom(before);
    focusHandle(it.id);
  }

  /** The frame in edit mode is as round as the card under it. */
  function roundLikeCard(node: HTMLElement): void {
    let card = node.parentElement?.querySelector('.u-dgrid-content')?.firstElementChild ?? null;
    for (let i = 0; card && i < 4; i++, card = card.firstElementChild) {
      const radius = getComputedStyle(card).borderTopLeftRadius;
      if (parseFloat(radius) > 0) return void (node.style.borderRadius = radius);
    }
  }

  // Text that was marked before would still be dragged.
  $effect(() => {
    if (editing) window.getSelection()?.removeAllRanges();
  });

  function focusHandle(id: string): void {
    gridEl?.querySelector<HTMLElement>(`.u-dgrid-cell[data-id="${CSS.escape(id)}"] .u-dgrid-handle`)?.focus();
  }
</script>

<svelte:window onkeydowncapture={onWindowKey} />
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  bind:this={gridEl}
  ondragstart={(e) => editing && e.preventDefault()}
  class={['u-dgrid', editing ? 'is-editing' : '', stacked ? 'is-stacked' : '', className].filter(Boolean).join(' ')}
  style:--dgrid-cols={cols}
  style:--dgrid-row={`${rowHeight}px`}
  style:--dgrid-gap={`${gap}px`}
>
  {#if drag?.active}
    {@const ghost = layout.get(drag.id)}
    {#if ghost}
      <div
        class="u-dgrid-ghost"
        aria-hidden="true"
        style:border-radius={drag.radius}
        style:grid-column={`${ghost.x + 1} / span ${ghost.w}`}
        style:grid-row={`${ghost.y + 1} / span ${ghost.h}`}
      ></div>
    {/if}
  {/if}
  {#each ordered as it (it.id)}
    {@const s = sizeOf(it)}
    {@const slot = layout.get(it.id)}
    {@const w = Math.min(s.w, cols)}
    {@const isDragging = drag?.active && drag.id === it.id}
    {@const off = isDragging ? dragOffset() : null}
    <div
      class={[
        'u-dgrid-cell',
        isDragging ? 'is-dragging' : '',
        resize?.id === it.id ? 'is-resizing' : ''
      ]
        .filter(Boolean)
        .join(' ')}
      data-id={it.id}
      style:grid-column={slot ? `${slot.x + 1} / span ${w}` : `span ${w}`}
      style:grid-row={slot ? `${slot.y + 1} / span ${s.h}` : `span ${s.h}`}
      style:border-radius={isDragging ? drag?.radius : undefined}
      style:transform={off ? `translate(${off.dx}px, ${off.dy}px)` : undefined}
    >
      <div class="u-dgrid-content" inert={editing}>
        {#if it.auto}
          <div class="u-dgrid-auto" use:measure={it.id}>{@render renderItem(it, { editing, w, h: s.h, stacked })}</div>
        {:else}
          {@render renderItem(it, { editing, w, h: s.h, stacked })}
        {/if}
      </div>

      {#if editing}
        <div
          use:roundLikeCard
          class="u-dgrid-handle"
          role="button"
          tabindex="0"
          aria-roledescription="movable card"
          aria-label={`${name(it)}, ${w} × ${s.h}`}
          aria-describedby={hintId}
          onpointerdown={(e) => onMoveDown(e, it.id)}
          onpointermove={onMoveMove}
          onpointerup={onMoveUp}
          onpointercancel={onMoveUp}
          onkeydown={(e) => void onKey(e, it)}
        >
          <span class="u-dgrid-tab u-num" aria-hidden="true">
            <span class="u-dgrid-grip"></span>
            {it.auto ? (stacked ? '' : w) : stacked ? s.h : `${w} × ${s.h}`}
          </span>
        </div>
        <div class="u-dgrid-acts">
          {#if onedit && editable(it)}
            <button type="button" class="u-dgrid-act" title={labels.edit} aria-label={`${labels.edit} ${name(it)}`} onclick={() => onedit(it)}><Icon name="pencil" size={12} /></button>
          {/if}
          {#if onduplicate && copyable(it)}
            <button type="button" class="u-dgrid-act" title={labels.duplicate} aria-label={`${labels.duplicate} ${name(it)}`} onclick={() => onduplicate(it)}><Icon name="copy" size={12} /></button>
          {/if}
          {#if onremove}
            <button type="button" class="u-dgrid-act is-danger" title={labels.remove} aria-label={`${labels.remove} ${name(it)}`} onclick={() => remove(it.id)}><Icon name="x" size={14} /></button>
          {/if}
        </div>
        {#if !it.auto || !stacked}<span
          class={['u-dgrid-resize', it.auto ? 'is-wide' : ''].filter(Boolean).join(' ')}
          role="presentation"
          title={labels.resize}
          onpointerdown={(e) => onResizeDown(e, it)}
          onpointermove={onResizeMove}
          onpointerup={onResizeUp}
          onpointercancel={onResizeUp}
        ></span>{/if}
      {/if}
    </div>
  {/each}
</div>
<div class="u-sr-only" aria-live="polite">{announcement}</div>
<div class="u-sr-only" id={hintId}>{hint}</div>
