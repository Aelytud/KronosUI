<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { reducedMotion } from '../platform/motion.js';

  /**
   * One place that shows one of several things, such as what belongs to the chosen segment. When
   * `key` changes, the new content is there at once and fades in while the height glides from the
   * old one to the new one. Nothing is shown twice and nothing waits.
   */
  interface Props {
    key: unknown;
    children: Snippet;
    class?: string;
  }
  let { key, children, class: className = '' }: Props = $props();

  let box = $state<HTMLDivElement | null>(null);
  /** Height as last painted, so a change in the middle of a movement goes on from there. */
  let height = 0;
  let current = untrack(() => key);
  let running: Animation | null = null;

  $effect(() => {
    if (!box) return;
    const watch = new ResizeObserver(() => (height = box?.offsetHeight ?? 0));
    watch.observe(box);
    return () => watch.disconnect();
  });

  $effect(() => {
    if (key === current) return;
    current = key;
    const el = box;
    if (!el || reducedMotion()) return;
    const from = height;
    running?.cancel();
    const to = el.offsetHeight;
    el.firstElementChild?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out', fill: 'backwards' });
    if (!from || Math.abs(from - to) < 1) return;
    // `backwards`: the first frame may come before the animation starts.
    running = el.animate([{ height: `${from}px`, overflowY: 'clip' }, { height: `${to}px`, overflowY: 'clip' }], { duration: 220, easing: 'cubic-bezier(0.215, 0.61, 0.355, 1)', fill: 'backwards' });
  });
</script>

<div bind:this={box} class={['u-swap', className].filter(Boolean).join(' ')}><div class="u-swap-in">{@render children()}</div></div>
