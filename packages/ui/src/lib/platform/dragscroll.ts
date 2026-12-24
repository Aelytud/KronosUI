import { reducedMotion } from './motion.js';

/** Movement in px that turns a press into a drag; below it the press stays a click. */
const SLOP = 5;

/**
 * Rows that scroll sideways can be dragged with the mouse and glide out, like on a touch screen.
 * Links and buttons inside keep working: only a press that moved is no click. Touch, pen and
 * trackpad scroll natively and are left alone. Use: `<ul {@attach dragScroll}>`.
 */
export function dragScroll(node: HTMLElement): () => void {
  let pointer: number | null = null;
  let startX = 0;
  let startLeft = 0;
  let lastX = 0;
  let lastAt = 0;
  let speed = 0;
  let moved = false;
  let frame = 0;

  const settle = (): void => {
    cancelAnimationFrame(frame);
    frame = 0;
    node.style.removeProperty('scroll-snap-type');
  };

  const glide = (): void => {
    let before = performance.now();
    const step = (now: number): void => {
      const dt = Math.min(32, now - before);
      before = now;
      node.scrollLeft -= speed * dt;
      speed *= 0.95 ** (dt / 16);
      if (Math.abs(speed) > 0.02) frame = requestAnimationFrame(step);
      else settle();
    };
    frame = requestAnimationFrame(step);
  };

  const down = (e: PointerEvent): void => {
    moved = false;
    if (e.pointerType !== 'mouse' || e.button !== 0 || node.scrollWidth <= node.clientWidth) return;
    if ((e.target as Element).closest('input, textarea, select, [contenteditable]')) return;
    cancelAnimationFrame(frame);
    pointer = e.pointerId;
    startX = lastX = e.clientX;
    startLeft = node.scrollLeft;
    lastAt = e.timeStamp;
    speed = 0;
  };
  const move = (e: PointerEvent): void => {
    if (e.pointerId !== pointer) return;
    const dx = e.clientX - startX;
    if (!moved) {
      if (Math.abs(dx) < SLOP) return;
      moved = true;
      // Only now: a captured pointer would send the click to the row instead of the link.
      node.setPointerCapture(e.pointerId);
      node.classList.add('is-dragging');
      node.style.scrollSnapType = 'none';
    }
    node.scrollLeft = startLeft - dx;
    const dt = Math.max(1, e.timeStamp - lastAt);
    speed = 0.7 * ((e.clientX - lastX) / dt) + 0.3 * speed;
    lastX = e.clientX;
    lastAt = e.timeStamp;
  };
  const up = (e: PointerEvent): void => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    if (!moved) return;
    node.classList.remove('is-dragging');
    // Held still before letting go: no glide.
    if (reducedMotion() || e.timeStamp - lastAt > 80 || Math.abs(speed) < 0.05) settle();
    else glide();
  };
  const click = (e: MouseEvent): void => {
    if (!moved) return;
    moved = false;
    e.preventDefault();
    e.stopPropagation();
  };
  // The browser would drag the link or picture itself.
  const noDrag = (e: Event): void => e.preventDefault();
  const stop = (): void => {
    if (frame) settle();
  };

  node.addEventListener('pointerdown', down);
  node.addEventListener('pointermove', move);
  node.addEventListener('pointerup', up);
  node.addEventListener('pointercancel', up);
  node.addEventListener('click', click, true);
  node.addEventListener('dragstart', noDrag);
  node.addEventListener('wheel', stop, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    node.removeEventListener('pointerdown', down);
    node.removeEventListener('pointermove', move);
    node.removeEventListener('pointerup', up);
    node.removeEventListener('pointercancel', up);
    node.removeEventListener('click', click, true);
    node.removeEventListener('dragstart', noDrag);
    node.removeEventListener('wheel', stop);
  };
}
