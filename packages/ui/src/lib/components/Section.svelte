<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    aside?: Snippet | string;
    children?: Snippet;
  }

  let { title, aside, children }: Props = $props();
</script>

<section class="u-section">
  <div class="u-section-head">
    <h2 class="u-section-title">{title}</h2>
    {#if typeof aside === 'string'}
      <span class="u-section-aside">{aside}</span>
    {:else if aside}
      <div class="u-section-aside">{@render aside()}</div>
    {/if}
  </div>
  {#if children}
    {@render children()}
  {/if}
</section>
