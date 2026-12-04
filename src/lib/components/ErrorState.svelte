<script lang="ts">
  import type { Snippet } from 'svelte';
  import AsciiField from './AsciiField.svelte';
  import Button from './Button.svelte';
  import Status from './Status.svelte';

  interface Props {
    title: string;
    description?: string;
    code?: string;
    details?: string;
    retryLabel?: string;
    backdrop?: boolean | 'contours' | 'grain';
    onretry?: () => void;
    action?: Snippet;
  }

  let {
    title,
    description,
    code,
    details,
    retryLabel = 'Try again',
    backdrop = false,
    onretry,
    action
  }: Props = $props();

  let showDetails = $state(false);
  const pattern = $derived(backdrop === 'contours' ? 'contours' : 'grain');
</script>

<div class={['u-empty', 'u-error-state', backdrop ? 'has-backdrop' : ''].filter(Boolean).join(' ')}>
  {#if backdrop}
    <AsciiField {pattern} fade="left" />
  {/if}
  <div class="u-empty-text">
    <Status tone="danger">{title}</Status>
    {#if description}
      <span class="u-error-desc">{description}</span>
    {/if}
    {#if code}
      <p class="u-error-code">{code}</p>
    {/if}
  </div>
  <div class="u-empty-action">
    {#if onretry}
      <Button variant="secondary" size="sm" icon="refresh" onclick={onretry}>{retryLabel}</Button>
    {/if}
    {#if details}
      <Button
        variant="ghost"
        size="sm"
        iconRight="chevron-down"
        class={showDetails ? 'is-open' : ''}
        onclick={() => (showDetails = !showDetails)}
      >
        Details
      </Button>
    {/if}
    {#if action}
      {@render action()}
    {/if}
  </div>
  {#if details && showDetails}
    <pre class="u-error-details">{details}</pre>
  {/if}
</div>
