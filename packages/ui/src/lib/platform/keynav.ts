/**
 * Keyboard navigation for pointer-free use (TV remote, wall panel, keyboard-only):
 *
 *   arrows             move focus to the nearest control in that direction
 *   Enter              activate the focused control (also tiles marked `data-nav`)
 *
 * With `wasd` on (TV remote, wall panel; off by default, since on a desk they are letters):
 *   W A S D            move like the arrows
 *   E                  activate the focused control
 *   Q                  like Escape: closes the open menu or dialog; if nothing is open,
 *                      calls `onQuit` (for example "leave the display" or "go back")
 *
 * Focus moves by geometry, not DOM order, so it follows grids and columns the way they
 * look. Controls that use the arrows themselves (sliders, menus, list boxes, tab lists,
 * text fields, a DashboardGrid in edit mode, ...) keep them: the listener runs last and
 * skips any key a component already handled. Inside an open modal only its controls count.
 * Mark extra targets with `data-nav`, opt a region out with `data-nav="off"`, and name the
 * starting point with `data-nav-default`.
 */

export interface KeyNavOptions {
  /**
   * Also accept W A S D, E and Q: for a remote or a wall panel, not a desk (default false).
   * A function decides per key press, e.g. `() => location.pathname.startsWith('/display')`.
   */
  wasd?: boolean | (() => boolean);
  /** Called when Q was pressed and nothing closed. */
  onQuit?: () => void;
  /** Turn navigation off while this returns false (for example during a remote stream). */
  when?: () => boolean;
}

type Dir = 'up' | 'down' | 'left' | 'right';

const ARROWS: Record<string, Dir> = { arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right' };
const WASD: Record<string, Dir> = { w: 'up', s: 'down', a: 'left', d: 'right' };

const FOCUSABLE = [
  'a[href]',
  'summary',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[role="button"]',
  '[data-nav]:not([data-nav="off"])'
].join(',');

/** Roles whose widgets move with the arrows on their own. */
const OWN_ARROWS = new Set(['slider', 'listbox', 'menu', 'menubar', 'menuitem', 'menuitemradio', 'menuitemcheckbox', 'option', 'tablist', 'tab', 'grid', 'gridcell', 'radiogroup', 'radio', 'tree', 'treeitem', 'spinbutton', 'combobox', 'textbox']);

function isTyping(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLInputElement) return !['button', 'checkbox', 'radio', 'submit', 'reset', 'range', 'color', 'file'].includes(el.type);
  return el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}

function ownsArrows(el: Element | null): boolean {
  for (let n: Element | null = el; n; n = n.parentElement) {
    if (n.getAttribute('data-nav') === 'off') return true;
    const role = n.getAttribute('role');
    if (role && OWN_ARROWS.has(role) && !n.hasAttribute('data-nav-spatial')) return true;
    if (n instanceof HTMLInputElement && n.type === 'range') return true;
  }
  return false;
}

/** The open modal, if any, else the whole page. */
function scope(): ParentNode {
  const modals = [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"], dialog[open]')].filter(visible);
  return modals.at(-1) ?? document.body;
}

function visible(el: HTMLElement): boolean {
  if (el.matches(':disabled, [aria-disabled="true"]') || el.closest('[inert], [aria-hidden="true"]')) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const st = getComputedStyle(el);
  return st.visibility !== 'hidden' && st.display !== 'none';
}

/** With W A S D a text field would swallow the next letters, so those skip text fields. */
function candidates(skipText = false): HTMLElement[] {
  const root = scope();
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => visible(el) && !el.closest('[data-nav="off"]') && !(skipText && isTyping(el)));
}

/** Where a first move starts when nothing has focus: the edge of the screen it moves away from. */
function edge(dir: Dir): DOMRect {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (dir === 'down') return new DOMRect(0, -1, w, 1);
  if (dir === 'up') return new DOMRect(0, h, w, 1);
  if (dir === 'right') return new DOMRect(-1, 0, 1, h);
  return new DOMRect(w, 0, 1, h);
}

/** Nearest candidate in `dir`: distance along the axis, plus a heavy penalty for drifting sideways. */
function nearest(from: DOMRect, dir: Dir, list: HTMLElement[], self: Element | null): HTMLElement | null {
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  const cx = from.left + from.width / 2;
  const cy = from.top + from.height / 2;
  for (const el of list) {
    if (self && (el === self || el.contains(self) || self.contains(el))) continue;
    const r = el.getBoundingClientRect();
    const ex = r.left + r.width / 2;
    const ey = r.top + r.height / 2;
    let main: number;
    let side: number;
    if (dir === 'right' || dir === 'left') {
      main = dir === 'right' ? r.left - from.right : from.left - r.right;
      if ((dir === 'right' ? ex - cx : cx - ex) <= 1) continue;
      const overlap = Math.min(r.bottom, from.bottom) - Math.max(r.top, from.top);
      side = overlap > 0 ? 0 : -overlap;
    } else {
      main = dir === 'down' ? r.top - from.bottom : from.top - r.bottom;
      if ((dir === 'down' ? ey - cy : cy - ey) <= 1) continue;
      const overlap = Math.min(r.right, from.right) - Math.max(r.left, from.left);
      side = overlap > 0 ? 0 : -overlap;
    }
    // Ties (a row of equal cards) go to the one nearest the top left.
    const score = Math.max(0, main) + side * 2 + (dir === 'up' || dir === 'down' ? r.left : r.top) / 10_000;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

function focus(el: HTMLElement): void {
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
}

let installed = 0;
const gameKeyChecks = new Set<() => boolean>();

/** True while an app has keyboard navigation on (ShortcutHelp lists the keys then). */
export function keyNavActive(): boolean {
  return installed > 0;
}

/** True when W A S D / E / Q are on too (TV-remote and wall-panel mode). */
export function keyNavGameKeys(): boolean {
  for (const on of gameKeyChecks) if (on()) return true;
  return false;
}

/** Starts listening; returns the function that stops it. Install once per app (layout). */
export function installKeyNav(options: KeyNavOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {};
  const { wasd: wasdOpt = false, onQuit, when } = options;
  const gameKeysOn = typeof wasdOpt === 'function' ? wasdOpt : () => wasdOpt;

  function onKey(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (when && !when()) return;
    const key = e.key.toLowerCase();
    const wasd = gameKeysOn();
    const active = document.activeElement;
    const onPage = active && active !== document.body ? (active as HTMLElement) : null;

    // In a single-line text field: arrow up/down leave it, Escape lets go of it.
    if (isTyping(active)) {
      const single = active instanceof HTMLInputElement && active.getAttribute('aria-expanded') !== 'true' && !active.closest('[role="combobox"]');
      if (single && key === 'escape') {
        (active as HTMLElement).blur();
        return;
      }
      if (!(single && (key === 'arrowup' || key === 'arrowdown'))) return;
    }

    const viaWasd = !ARROWS[key];
    const dir = ARROWS[key] ?? (wasd && !e.shiftKey ? WASD[key] : undefined);
    if (dir) {
      if (!isTyping(active) && ownsArrows(active)) return;
      const list = candidates(viaWasd);
      if (!list.length) return;
      const inScope = onPage && list.includes(onPage);
      let next: HTMLElement | null;
      if (!inScope) {
        // Nothing focused yet: start in the page content, not in the sidebar beside it. Moving
        // left from nowhere is the one way that means "the sidebar".
        const content = document.querySelector<HTMLElement>('[data-nav-main], .u-main-row, main');
        const inContent = content && dir !== 'left' && scope().contains(content) ? list.filter((el) => content.contains(el)) : [];
        next =
          list.find((el) => el.hasAttribute('data-nav-default')) ??
          (inContent.length ? nearest(edge(dir === 'up' ? 'up' : 'down'), dir === 'up' ? 'up' : 'down', inContent, null) : null) ??
          nearest(edge(dir), dir, list, null);
      } else {
        next = nearest(onPage.getBoundingClientRect(), dir, list, onPage);
      }
      if (next) {
        e.preventDefault();
        focus(next);
      }
      return;
    }

    // Enter presses tiles that are not real buttons or links (they carry data-nav).
    if (key === 'enter' && onPage && !(onPage instanceof HTMLButtonElement) && !(onPage instanceof HTMLAnchorElement) && onPage.hasAttribute('data-nav')) {
      e.preventDefault();
      onPage.click();
      return;
    }

    // E / Q only belong to the TV-remote mode (with W A S D); on a desk they are letters.
    if (!wasd) return;

    if (key === 'e' && !e.shiftKey && onPage) {
      e.preventDefault();
      onPage.click();
      return;
    }

    if (key === 'q' && !e.shiftKey) {
      // Something open (menu, dialog, popover)? Then Q only closes it, never quits.
      const open = document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], dialog[open], [data-popover-open]');
      const esc = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true });
      (onPage ?? document.body).dispatchEvent(esc);
      if (!esc.defaultPrevented && !open) onQuit?.();
      e.preventDefault();
    }
  }

  window.addEventListener('keydown', onKey);
  installed += 1;
  gameKeyChecks.add(gameKeysOn);
  return () => {
    installed -= 1;
    gameKeyChecks.delete(gameKeysOn);
    window.removeEventListener('keydown', onKey);
  };
}
