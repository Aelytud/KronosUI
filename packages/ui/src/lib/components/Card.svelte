<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    description?: string;
    aside?: Snippet | string;
    onclick?: () => void;
    class?: string;
    children?: Snippet;
  }

  let {
    title,
    description,
    aside,
    onclick,
    class: className = '',
    children
  }: Props = $props();
</script>

{#if onclick}
  <button
    type="button"
    class={['u-card', 'is-clickable', className].filter(Boolean).join(' ')}
    {onclick}
  >
    <div class="u-card-row">
      <span class="u-card-title">{title}</span>
      {#if typeof aside === 'string'}
        <span class="u-card-desc">{aside}</span>
      {:else if aside}
        {@render aside()}
      {/if}
    </div>
    {#if description}
      <span class="u-card-desc">{description}</span>
    {/if}
    {#if children}{@render children()}{/if}
  </button>
{:else}
  <div class={['u-card', className].filter(Boolean).join(' ')}>
    <div class="u-card-row">
      <span class="u-card-title">{title}</span>
      {#if typeof aside === 'string'}
        <span class="u-card-desc">{aside}</span>
      {:else if aside}
        {@render aside()}
      {/if}
    </div>
    {#if description}
      <span class="u-card-desc">{description}</span>
    {/if}
    {#if children}{@render children()}{/if}
  </div>
{/if}
