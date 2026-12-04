<script lang="ts">
  import type { BreadcrumbItem } from '../platform/types.js';

  interface Props {
    items: BreadcrumbItem[];
  }

  let { items }: Props = $props();
</script>

<nav class="u-crumbs" aria-label="Breadcrumb">
  {#each items as item, idx}
    {#if idx > 0}
      <span class="u-crumb-sep" aria-hidden="true">/</span>
    {/if}
    {#if item.href && idx < items.length - 1}
      <a class="u-crumb" href={item.href}>{item.label}</a>
    {:else}
      <span class="u-crumb is-current">{item.label}</span>
    {/if}
  {/each}
</nav>
