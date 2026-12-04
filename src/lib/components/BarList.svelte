<script lang="ts">
  import type { BarListItem } from '../platform/types.js';

  interface Props {
    items: BarListItem[];
  }

  let { items }: Props = $props();
  const maxValue = $derived(Math.max(1, ...items.map((i) => i.value)));
</script>

<ul class="u-barlist">
  {#each items as item, idx}
    {@const pct = Math.min(100, Math.max(0, (item.value / maxValue) * 100))}
    <li>
      <div class="u-barlist-row">
        <span class="u-barlist-rank">{idx + 1}</span>
        <span class="u-barlist-label">{item.label}</span>
        <span class="u-barlist-value">{item.display ?? item.value}</span>
      </div>
      <div class="u-barlist-track">
        <div
          class={['u-barlist-fill', item.main || idx === 0 ? 'is-main' : ''].filter(Boolean).join(' ')}
          style:width="{pct}%"
        ></div>
      </div>
    </li>
  {/each}
</ul>
