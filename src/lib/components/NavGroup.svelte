<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title?: string;
    children?: Snippet;
  }

  let { title, children }: Props = $props();
</script>

<div class="u-nav-group">
  {#if title}
    <div class="u-nav-group-title">{title}</div>
  {/if}
  {#if children}
    {@render children()}
  {/if}
</div>
