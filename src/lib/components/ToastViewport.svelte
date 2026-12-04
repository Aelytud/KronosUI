<script lang="ts">
  import { dismissToast, getToasts } from '../platform/toast.svelte.js';
  import Button from './Button.svelte';
  import Status from './Status.svelte';

  const toasts = $derived(getToasts());
</script>

{#if toasts.length > 0}
  <div class="u-toast-viewport" aria-live="polite">
    {#each toasts as toast (toast.id)}
      <div class="u-toast" role="status">
        {#if toast.tone}
          <Status tone={toast.tone} />
        {/if}
        <div class="u-toast-body">
          <span class="u-toast-title">{toast.title}</span>
          {#if toast.description}
            <span class="u-toast-desc">{toast.description}</span>
          {/if}
        </div>
        {#if toast.actionLabel && toast.onAction}
          <Button size="sm" variant="ghost" onclick={toast.onAction}>{toast.actionLabel}</Button>
        {/if}
        <Button
          size="sm"
          variant="ghost"
          icon="x"
          label="Dismiss"
          tooltip={false}
          onclick={() => dismissToast(toast.id)}
        />
      </div>
    {/each}
  </div>
{/if}

<style>
  .u-toast-viewport {
    position: fixed;
    right: var(--space-4);
    bottom: calc(var(--statusline) + var(--space-4));
    z-index: 50;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-width: calc(100vw - var(--space-8));
  }
</style>
