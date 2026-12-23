import { cubicOut } from 'svelte/easing';
import type { Action } from 'svelte/action';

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

interface NavLike {
  from: { url: URL } | null;
  to: { url: URL } | null;
  complete: Promise<void>;
}

/**
 * Page change: the new page rises in once it is mounted. Unlike a view transition this never
 * freezes the document, so a click during the change (the next nav item, a row) is not lost.
 * Use with SvelteKit: `onNavigate(pageTransition)`. Query-only changes (selecting a row) are left alone.
 */
export function pageTransition(nav: NavLike): void {
  if (typeof document === 'undefined' || reducedMotion()) return;
  if (!nav.from || !nav.to || nav.from.url.pathname === nav.to.url.pathname) return;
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

