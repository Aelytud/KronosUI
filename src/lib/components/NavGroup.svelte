<script lang="ts">
  import type { Snippet } from 'svelte';
  import { flipChildren } from '../platform/flip.js';

  interface Props {
    /** Section label ("Build"). In a collapsed sidebar it folds into a thin rule. */
    title?: string;
    children?: Snippet;
  }

  let { title, children }: Props = $props();
</script>

<div class="u-nav-group">
  {#if title}
    <div class="u-nav-group-label">
      <div class="u-nav-group-clip">
        <div class="u-nav-group-title">{title}</div>
      </div>
    </div>
  {/if}
  <ul class="u-nav-menu" role="list" use:flipChildren>
    {#if children}
      {@render children()}
    {/if}
  </ul>
</div>
