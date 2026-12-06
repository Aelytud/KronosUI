<script lang="ts">
  import { Tween } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { reducedMotion } from '../platform/motion.js';

  interface Props {
    value: string | number;
    unit?: string;
    /** Count to a new number instead of jumping (live values). Numbers only. */
    animate?: boolean;
    /** Formats the (tweened) number; default rounds to the digits of `value`. */
    format?: (n: number) => string;
  }

  let { value, unit, animate = false, format }: Props = $props();

  const digits = $derived(typeof value === 'number' ? (String(value).split('.')[1]?.length ?? 0) : 0);
  const tween = new Tween(0, { duration: 0 });
  let first = true;

  $effect(() => {
    if (typeof value !== 'number') return;
    const instant = first || !animate || reducedMotion();
    first = false;
    void tween.set(value, instant ? { duration: 0 } : { duration: 420, easing: cubicOut });
  });

  const shown = $derived(
    typeof value !== 'number' ? value : format ? format(tween.current) : tween.current.toFixed(Math.min(digits, 2))
  );
</script>

<span class="u-num">
  {shown}{#if unit}&#160;<span class="u-unit">{unit}</span>{/if}
</span>
