<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fade } from 'svelte/transition';
  import { reducedMotion, reveal } from '../platform/motion.js';
  import Icon from './Icon.svelte';

  /**
   * Cloudflare-style collapsible settings row: flat 1px border, plain inline
   * summary text when collapsed, clean chevron action on the right.
   */
  interface Props {
    title: string;
    description?: string;
    summary?: string[];
    open?: boolean;
    children?: Snippet;
    class?: string;
  }

  let {
    title,
    description,
    summary = [],
    open = $bindable(false),
    children,
    class: className = ''
  }: Props = $props();
</script>

<section class={['u-disc', open && 'is-open', className].filter(Boolean).join(' ')}>
  <button
    type="button"
    class="u-disc-head"
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <div class="u-disc-text">
      <div class="u-disc-title">{title}</div>
      {#if description}
        <div class="u-disc-desc">{description}</div>
      {/if}
    </div>
    {#if !open && summary.length > 0}
      <span class="u-disc-summary" in:fade={{ duration: reducedMotion() ? 0 : 180 }}>{summary.join(' · ')}</span>
    {/if}
    <span class="u-disc-action">
      <span>{open ? 'Hide' : 'Show'}</span>
      <Icon name="chevron-down" size={14} class="u-disc-chev" />
    </span>
  </button>

  {#if open && children}
    <div class="u-disc-body" transition:reveal>
      {@render children()}
    </div>
  {/if}
</section>
