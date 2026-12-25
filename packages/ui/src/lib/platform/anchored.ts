/**
 * Floating layers that no frame can cut off. The node stays where it is in the DOM (so clicks
 * inside still count as inside, and a dialog keeps it reachable) but is painted in the browser's
 * top layer. Menus, pickers, panels, tooltips and dialogs of the kit all use this, so the one
 * opened last is always in front, whatever z-index or `overflow` surrounds it.
 *
 * Open layers form one stack. Escape closes only the topmost, a press or focus outside closes
 * everything down to the next dialog.
 */

export type CloseReason = 'escape' | 'outside';

export interface LayerOptions {
  /** Called when the reader wants the layer gone. Without it Escape goes on to whoever else listens. */
  onclose?: (reason: CloseReason) => void;
  /** Presses inside count as inside. Defaults to the parent element, which wraps the control. */
  root?: HTMLElement | null;
  /** A dialog: what lies under it stays open and gets no keys until it is gone. */
  modal?: boolean;
}

interface Layer {
  node: HTMLElement;
  options: LayerOptions;
}

const layers: Layer[] = [];
/** Toasts: they stay in front of anything that opens after them. */
const always = new Set<HTMLElement>();

/** Layers that are on screen; one that is fading out no longer counts. */
const live = (): Layer[] => layers.filter((l) => !l.node.inert && l.node.dataset.state !== 'closed');

function paint(node: HTMLElement): void {
  if (typeof node.showPopover !== 'function' || !node.isConnected) return;
  node.setAttribute('popover', 'manual');
  if (node.matches(':popover-open')) node.hidePopover();
  node.showPopover();
}

const rootOf = (l: Layer): HTMLElement => l.options.root ?? l.node.parentElement ?? l.node;

/** Puts the focus back on the control a layer belongs to. */
export function focusTrigger(root: HTMLElement | null | undefined): void {
  const all = root?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
  for (const el of all ?? []) {
    const layer = el.closest('[popover]');
    if (layer && root?.contains(layer)) continue;
    el.focus({ preventScroll: true });
    return;
  }
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || e.isComposing) return;
  const top = live().at(-1);
  if (!top?.options.onclose) return;
  // Nothing behind the menu (a dialog, a page shortcut) may act on the same press.
  e.preventDefault();
  e.stopImmediatePropagation();
  const root = rootOf(top);
  top.options.onclose('escape');
  if (!top.options.modal && root !== top.node) focusTrigger(root);
}

function onOutside(e: Event): void {
  const target = e.target;
  if (!(target instanceof Node)) return;
  for (const node of always) if (node.contains(target)) return;
  for (const layer of live().reverse()) {
    if (layer.options.modal || layer.node.contains(target) || rootOf(layer).contains(target)) return;
    layer.options.onclose?.('outside');
  }
}

function listen(on: boolean): void {
  const act = on ? 'addEventListener' : 'removeEventListener';
  window[act]('keydown', onKeydown as EventListener, true);
  window[act]('pointerdown', onOutside, true);
  window[act]('focusin', onOutside, true);
}

/** Paints the node above everything; the caller positions it with fixed coordinates. */
export function topLayer(node: HTMLElement, options: LayerOptions = {}): { update: (next: LayerOptions) => void; destroy: () => void } {
  paint(node);
  for (const el of always) paint(el);
  const layer: Layer = { node, options };
  const stacked = options.modal || options.onclose;
  if (stacked) {
    if (layers.length === 0) listen(true);
    layers.push(layer);
  }
  return {
    update(next) {
      layer.options = next;
    },
    destroy() {
      const at = layers.indexOf(layer);
      if (at >= 0) {
        layers.splice(at, 1);
        if (layers.length === 0) listen(false);
      }
      if (node.isConnected && typeof node.hidePopover === 'function' && node.matches(':popover-open')) node.hidePopover();
    }
  };
}

/** Like `topLayer`, but stays in front of layers that open later (toasts). */
export function alwaysOnTop(node: HTMLElement): { destroy: () => void } {
  paint(node);
  always.add(node);
  return { destroy: () => void always.delete(node) };
}

/** A press on a toast is no press beside the dialog. */
export const isToast = (target: EventTarget | null): boolean => target instanceof Node && [...always].some((el) => el.contains(target));

export interface AnchorOptions extends LayerOptions {
  /** Edge of the anchor the layer lines up with. */
  align?: 'start' | 'end';
  /** Defaults to the parent element, which wraps the control. */
  anchor?: HTMLElement | null;
  /** Distance to the anchor. */
  gap?: number;
  /**
   * auto: below the control, above it where there is more room.
   * joined-up, joined-down: one surface with the control, same width, overlapping its border.
   * css: the stylesheet says where it goes; only layer and closing are handled here.
   */
  place?: 'auto' | 'joined-up' | 'joined-down' | 'css';
}

const GAP = 6;
const EDGE = 8;

/** Ancestors that hide what scrolls out of them. */
function clippers(el: HTMLElement | null): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (let p = el?.parentElement; p && p !== document.body; p = p.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(p);
    if (overflowX !== 'visible' || overflowY !== 'visible') out.push(p);
    if (p.hasAttribute('popover')) break;
  }
  return out;
}

/** Places the layer at its control and keeps it there while the page scrolls or changes. */
export function anchored(node: HTMLElement, options: AnchorOptions = {}): { update: (next: AnchorOptions) => void; destroy: () => void } {
  let current = options;
  const anchorEl = (): HTMLElement | null => current.anchor ?? node.parentElement;
  const layer = topLayer(node, options);
  if (options.place === 'css') return layer;

  const frames = clippers(anchorEl());
  const style = node.style;
  style.position = 'fixed';
  style.right = 'auto';
  style.margin = '0';
  /** Stays as chosen while it fits, so a list that gets shorter does not jump over its field. */
  let up: boolean | null = null;

  function place(): void {
    const anchor = anchorEl();
    if (!anchor) return;
    const at = anchor.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const mode = current.place ?? 'auto';
    const joined = mode !== 'auto';
    const gap = joined ? -1 : (current.gap ?? GAP);

    const scrolled = node.scrollTop;
    style.maxHeight = '';
    if (joined) style.width = `${at.width}px`;
    else style.minWidth = `${Math.min(at.width, vw - 2 * EDGE)}px`;
    const height = node.offsetHeight;
    const width = node.offsetWidth;

    const below = vh - at.bottom - gap - EDGE;
    const above = at.top - gap - EDGE;
    if (joined) up = mode === 'joined-up';
    else if (up === null || height > (up ? above : below)) up = height > below && above > below;
    const room = Math.max(up ? above : below, 96);
    if (height > room) {
      // A stylesheet may set its own limit with !important; the room on screen is the harder one.
      style.setProperty('max-height', `${room}px`, 'important');
      style.overflowY = 'auto';
    }
    if (node.scrollTop !== scrolled) node.scrollTop = scrolled;

    const end = current.align === 'end';
    const left = end ? at.right - width : at.left;
    style.left = `${joined ? at.left : Math.max(EDGE, Math.min(left, vw - width - EDGE))}px`;
    // The edge at the control is the fixed one: a layer that grows or shrinks stays attached.
    style.top = up ? 'auto' : `${at.bottom + gap}px`;
    style.bottom = up ? `${vh - at.top + gap}px` : 'auto';
    style.transformOrigin = `${up ? 'bottom' : 'top'} ${end ? 'right' : 'left'}`;

    // The control is scrolled out of its frame: a menu without its control makes no sense.
    const gone =
      at.bottom <= 0 || at.top >= vh ||
      frames.some((f) => {
        const r = f.getBoundingClientRect();
        return at.bottom <= r.top || at.top >= r.bottom || at.right <= r.left || at.left >= r.right;
      });
    node.toggleAttribute('data-away', gone);
  }

  place();
  const sizes = new ResizeObserver(place);
  sizes.observe(node);

  // Scrolling, a folding section, a loading row: whatever moves the control moves the layer.
  let seen = '';
  let frame = 0;
  function follow(): void {
    const r = anchorEl()?.getBoundingClientRect();
    const now = r ? `${r.left},${r.top},${r.width},${r.height},${window.innerWidth},${window.innerHeight}` : '';
    if (now !== seen) {
      seen = now;
      place();
    }
    frame = requestAnimationFrame(follow);
  }
  follow();

  return {
    update(next) {
      current = next;
      layer.update(next);
      place();
    },
    destroy() {
      sizes.disconnect();
      cancelAnimationFrame(frame);
      layer.destroy();
    }
  };
}
