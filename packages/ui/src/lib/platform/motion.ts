import { cubicOut } from 'svelte/easing';
import type { Action } from 'svelte/action';
import type { TransitionConfig } from 'svelte/transition';

/** True when the user asked the OS for less motion. */
export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Durations for Svelte transitions and animate:, in step with the CSS tokens. */
export const DUR = { 1: 80, 2: 120, 3: 180, 4: 280 } as const;

/** `animate:flip` settings for rows and list items that move. */
export const MOVE = { duration: 220, easing: cubicOut } as const;

/**
 * Briefly highlights an element when `value` changes after the first render:
 * live numbers in tables and lists, so a change is seen without being read.
 */
export const flash: Action<HTMLElement, unknown> = (node, value) => {
  let last = value;
  let timer = 0;
  return {
    update(next) {
      if (next === last) return;
      last = next;
      if (reducedMotion()) return;
      node.classList.remove('u-flash');
      // Restart the animation when two changes come close together.
      void node.offsetWidth;
      node.classList.add('u-flash');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => node.classList.remove('u-flash'), 1200);
    },
    destroy() {
      window.clearTimeout(timer);
    }
  };
};

/**
 * Something that comes or goes inside a stack: it opens and closes in height, and takes the gap
 * of the stack along, so what follows glides instead of jumping. Use it on an element
 * (`transition:reveal`) or with the `Reveal` component.
 */
export function reveal(node: Element, { duration = 200, off = false }: { duration?: number; off?: boolean } = {}): TransitionConfig {
  if (off || reducedMotion()) return { duration: 0 };
  const own = getComputedStyle(node);
  const px = (v: string) => Number.parseFloat(v) || 0;
  const around = node.parentElement ? getComputedStyle(node.parentElement) : null;
  const isStack = around?.display.endsWith('flex') && around.flexDirection.startsWith('column');
  const gap = isStack ? px(around!.rowGap) : 0;
  const isFirst = !node.previousElementSibling;
  // The gap belongs to the side where a neighbour stands.
  const top = px(own.marginTop);
  const bottom = px(own.marginBottom);
  const gapTop = isFirst ? 0 : gap;
  const gapBottom = isFirst && node.nextElementSibling ? gap : 0;
  const height = (node as HTMLElement).offsetHeight;
  return {
    duration,
    easing: cubicOut,
    css: (t) =>
      `overflow-y: clip; flex: none; box-sizing: border-box; min-height: 0; height: ${t * height}px; opacity: ${t};` +
      `padding-top: ${t * px(own.paddingTop)}px; padding-bottom: ${t * px(own.paddingBottom)}px;` +
      `margin-top: ${t * top - (1 - t) * gapTop}px; margin-bottom: ${t * bottom - (1 - t) * gapBottom}px;`
  };
}

interface NavLike {
  from: { url: URL } | null;
  to: { url: URL } | null;
  complete: Promise<void>;
}

/**
 * Page change: the new page rises in once it is mounted. Unlike a view transition this never
 * freezes the document, so a click during the change (the next nav item, a row) is not lost.
 * Use with SvelteKit: `onNavigate(pageTransition)`. Another tab of the same page (`?tab=`) fades in
 * under its tabs; other changes of the query, such as selecting a row, are left alone.
 */
export function pageTransition(nav: NavLike): void {
  if (typeof document === 'undefined' || reducedMotion()) return;
  if (!nav.from || !nav.to) return;
  if (nav.from.url.pathname === nav.to.url.pathname) {
    if (nav.from.url.searchParams.get('tab') === nav.to.url.searchParams.get('tab')) return;
    void nav.complete.then(() => document.querySelector('.u-main-row .u-main-body')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR[3], easing: 'ease-out' }));
    return;
  }
  void nav.complete.then(() => {
    // The row itself carries the frame (background, edge) and must stand still.
    const el = document.querySelector<HTMLElement>('.u-main-row .u-main-col') ?? document.querySelector<HTMLElement>('.u-main-row > *');
    if (!el) return;
    el.getAnimations().forEach((a) => a.cancel());
    el.animate(
      [
        { opacity: 0, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" }
      ],
      { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
    );
  });
}

