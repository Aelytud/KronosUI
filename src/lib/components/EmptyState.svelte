<script lang="ts">
  import type { Snippet } from 'svelte';
  import AsciiField from './AsciiField.svelte';

  interface Props {
    title: string;
    description?: string;
    backdrop?: boolean | 'contours' | 'grain';
    action?: Snippet;
  }

  let { title, description, backdrop = false, action }: Props = $props();
  const pattern = $derived(backdrop === 'grain' ? 'grain' : 'contours');
</script>

<div class={['u-empty', backdrop ? 'has-backdrop' : ''].filter(Boolean).join(' ')}>
  {#if backdrop}
    <AsciiField {pattern} fade="left" />
  {/if}
  <p class="u-empty-text">
    <span class="u-empty-title">{title}</span>
    {#if description}
      {' '}<span>{description}</span>
    {/if}
  </p>
  {#if action}
    <div class="u-empty-action">{@render action()}</div>
  {/if}
</div>
