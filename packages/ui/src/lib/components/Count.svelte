<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    children?: Snippet;
  }

  let { children }: Props = $props();
</script>

<span class="u-count">
  {#if children}{@render children()}{/if}
</span>
