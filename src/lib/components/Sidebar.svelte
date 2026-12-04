<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    label?: string;
    secondary?: boolean;
    class?: string;
    header?: Snippet;
    footer?: Snippet;
    children?: Snippet;
  }

  let {
    label = 'Navigation',
    secondary = false,
    class: className = '',
    header,
    footer,
    children
  }: Props = $props();
</script>

<aside
  class={['u-sidebar', secondary ? 'is-secondary' : '', className].filter(Boolean).join(' ')}
  aria-label={label}
>
  {#if header}
    <div class="u-sidebar-head">
      {@render header()}
    </div>
  {/if}
  <div class="u-sidebar-body">
    {#if children}
      {@render children()}
    {/if}
  </div>
  {#if footer}
    <div class="u-sidebar-foot">
      {@render footer()}
    </div>
  {/if}
</aside>
