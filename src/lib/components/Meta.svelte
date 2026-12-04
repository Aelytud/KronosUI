<script lang="ts">
  import type { MetaItem } from '../platform/types.js';

  interface Props {
    items: MetaItem[];
  }

  let { items }: Props = $props();
</script>

<div class="u-meta">
  {#each items as item}
    <span class={['u-meta-item', item.tone ? `is-${item.tone}` : ''].filter(Boolean).join(' ')}>
      {#if item.value !== undefined}
        <span class="u-meta-value">{item.value}</span>
      {/if}
      {#if item.label}
        <span class="u-meta-label">{item.label}</span>
      {/if}
    </span>
  {/each}
</div>
