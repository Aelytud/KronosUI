<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    subtitle?: string;
    status?: Snippet;
    actions?: Snippet;
    children?: Snippet;
  }

  let { title, subtitle, status, actions, children }: Props = $props();
</script>

<aside class="u-inspector" aria-label={title}>
  <div class="u-inspector-head">
    <div class="u-inspector-title">
      <span class="u-inspector-name">{title}</span>
      {#if status}
        {@render status()}
      {/if}
    </div>
    {#if subtitle}
      <div class="u-inspector-sub">{subtitle}</div>
    {/if}
    {#if actions}
      <div class="u-inspector-actions">{@render actions()}</div>
    {/if}
  </div>
  {#if children}
    {@render children()}
  {/if}
</aside>
