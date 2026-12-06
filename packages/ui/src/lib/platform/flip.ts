import { reducedMotion } from './motion.js';

/**
 * Svelte action for a list whose children come and go (recents, live
 * lists): items that move glide to their new place, new items are pushed in
 * from above. It remembers where each child sat, so it works with any keyed each,
 * including lists of components, without wrapping them.
 */
export function flipChildren(node: HTMLElement, opts: { duration?: number } = {}) {
  const duration = opts.duration ?? 260;
  const easing = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
  let tops = new WeakMap<Element, number>();
  let primed = false;

  const snapshot = () => {
    tops = new WeakMap();
    for (const el of node.children) tops.set(el, (el as HTMLElement).offsetTop);
  };

  const mo = new MutationObserver((records) => {
    if (!records.some((r) => r.type === 'childList')) return;
    if (!primed || reducedMotion()) return snapshot();
    const firstItem = [...node.children].find((c) => (c as HTMLElement).offsetHeight > 0 && c.getAttribute('aria-hidden') !== 'true');
    for (const child of node.children) {
      const el = child as HTMLElement;
      let before = tops.get(el);
      // An item promoted to the top (a revisited recent) arrives from above like a new
      // one, instead of travelling up past the others.
      if (before !== undefined && el === firstItem && before > el.offsetTop + 0.5) before = undefined;
      if (before === undefined) {
        // New item: hidden items (zero height) are skipped.
        if (el.offsetHeight === 0) continue;
        // Pushed in from above while the rest slides down: one motion, not two.
        el.animate(
          [
            { opacity: 0, transform: `translateY(${-el.offsetHeight}px)` },
            { opacity: 1, transform: 'none' }
          ],
          { duration, easing, fill: 'backwards' }
        );
      } else {
        const dy = before - el.offsetTop;
        if (Math.abs(dy) > 0.5) {
          el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration, easing });
        }
      }
    }
    snapshot();
  });
  mo.observe(node, { childList: true });

  // Layout changes without list changes (a group opening) move items too; keep the cache current.
  const ro = new ResizeObserver(() => snapshot());
  ro.observe(node);

  // Skip the first render: only later changes animate.
  requestAnimationFrame(() => {
    snapshot();
    primed = true;
  });

  return {
    destroy() {
      mo.disconnect();
      ro.disconnect();
    }
  };
}
