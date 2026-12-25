<script lang="ts">
  import { flip } from 'svelte/animate';
  import { MOVE, reducedMotion } from '../platform/motion.js';
  import type { BarListItem } from '../platform/types.js';

  interface Props {
    items: BarListItem[];
    /**
     * Hold the current order until a value clearly overtakes its neighbour
     * (by `hold` of the largest value, default 4 %). Live lists then don't
     * shuffle every tick when two values are close. `0` sorts strictly.
     */
    hold?: number;
    /** Placeholder rows until data arrives. */
    loading?: boolean;
    skeletonRows?: number;
    /** Shown when there is nothing to list. */
    emptyText?: string;
  }

  let { items, hold = 0.04, loading = false, skeletonRows = 6, emptyText = 'No data yet' }: Props = $props();
  const maxValue = $derived(Math.max(1, ...items.map((i) => i.value)));

  let held: string[] = [];
  const ordered = $derived.by(() => {
    const byLabel = new Map(items.map((i) => [i.label, i]));
    const same = held.length === items.length && held.every((l) => byLabel.has(l));
    if (!same || hold <= 0) {
      held = items.map((i) => i.label);
      return items;
    }
    const list = held.map((l) => byLabel.get(l)!);
    const margin = maxValue * hold;
    // One bubble pass per update: an item climbs at most one place per tick, so moves stay legible.
    for (let i = 1; i < list.length; i++) {
      if (list[i]!.value > list[i - 1]!.value + margin) [list[i - 1], list[i]] = [list[i]!, list[i - 1]!];
    }
    held = list.map((i) => i.label);
    return list;
  });
  const move = { ...MOVE, duration: reducedMotion() ? 0 : 320 };
  // Bars grow from zero once mounted, then ease to each new value.
  let ready = $state(false);
  $effect(() => {
    const id = requestAnimationFrame(() => (ready = true));
    return () => cancelAnimationFrame(id);
  });
</script>

{#if loading}
  <ul class="u-barlist is-skel" aria-hidden="true">
    {#each Array(skeletonRows) as _, i}
      <li>
        <div class="u-barlist-row">
          <span class="u-barlist-rank">{i + 1}</span>
          <span class="u-skel is-text" style:width="{[38, 30, 44, 26, 34, 28][i % 6]}%" style:--d="{i * 40}ms"></span>
          <span class="u-skel is-text" style:width="40px" style:margin-left="auto" style:--d="{i * 40}ms"></span>
        </div>
        <div class="u-barlist-track"><span class="u-skel" style:width="{Math.max(8, 92 - i * 16)}%" style:--d="{i * 40}ms"></span></div>
      </li>
    {/each}
  </ul>
{:else if items.length === 0}
  <p class="u-barlist-none">{emptyText}</p>
{:else}
<ul class="u-barlist">
  {#each ordered as item, idx (item.label)}
    {@const pct = Math.min(100, Math.max(0, (item.value / maxValue) * 100))}
    <li animate:flip={move}>
      <div class="u-barlist-row">
        <span class="u-barlist-rank">{idx + 1}</span>
        <span class="u-barlist-label">{item.label}</span>
        <span class="u-barlist-value">{item.display ?? item.value}</span>
      </div>
      <div class="u-barlist-track">
        <div
          class={['u-barlist-fill', (item.main || idx === 0) && 'is-main'].filter(Boolean).join(' ')}
          style:width="{ready ? pct : 0}%"
          style:--i={idx}
          style:--bar-c={item.color ? `var(--${item.color})` : undefined}
        ></div>
      </div>
    </li>
  {/each}
</ul>
{/if}
