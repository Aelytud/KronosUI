<script lang="ts">
  import type { MetaItem } from '../platform/types.js';

  interface Props {
    items: MetaItem[];
    /** Keep the labels, put placeholders where the values go. */
    loading?: boolean;
  }

  let { items, loading = false }: Props = $props();
</script>

<div class="u-meta">
  {#each items as item, i}
    <span class={['u-meta-item', item.tone && !loading ? `is-${item.tone}` : ''].filter(Boolean).join(' ')}>
      {#if loading && item.value !== undefined}
        <span class="u-skel u-meta-skel" style:width="{String(item.value).length > 3 ? 44 : 22}px" style:--d="{i * 50}ms"></span>
      {:else if item.value !== undefined}
        <span class="u-meta-value">{item.value}</span>
      {/if}
      {#if item.label}
        <span class="u-meta-label">{item.label}</span>
      {/if}
    </span>
  {/each}
</div>
