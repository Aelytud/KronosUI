<script lang="ts">
  import { dismissToast, getToasts, pauseToast, resumeToast } from '../platform/toast.svelte.js';
  import { alwaysOnTop } from '../platform/anchored.js';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';

  interface Props {
    /**
     * corner: fixed at the bottom right. sidebar: in the flow, in the shell's sidebar above the
     * account box; new ones arrive at the bottom, older ones move up and fade out at the top.
     */
    placement?: 'corner' | 'sidebar';
  }
  let { placement = 'corner' }: Props = $props();

  const toasts = $derived(getToasts());
  const front = (node: HTMLElement) => (placement === 'corner' ? alwaysOnTop(node) : undefined);
</script>

{#if toasts.length > 0}
  <div use:front class={['u-toast-viewport', placement === 'sidebar' ? 'is-sidebar' : ''].filter(Boolean).join(' ')} aria-live="polite">
    {#each toasts as toast (toast.id)}
      <div
        class={['u-toast', toast.leaving ? 'is-leaving' : '', toast.paused ? 'is-paused' : ''].filter(Boolean).join(' ')}
        role="status"
        onpointerenter={() => pauseToast(toast.id)}
        onpointerleave={() => resumeToast(toast.id)}
        onfocusin={() => pauseToast(toast.id)}
        onfocusout={() => resumeToast(toast.id)}
      >
        {#if toast.tone}
          <Icon
            name={toast.tone === 'success' ? 'check-circle' : toast.tone === 'danger' ? 'x-circle' : toast.tone === 'warning' ? 'alert-triangle' : 'info'}
            size={16}
            class="u-toast-icon is-{toast.tone}"
          />
        {/if}
        <div class="u-toast-body">
          <span class="u-toast-title">{toast.title}</span>
          {#if toast.description}
            <span class="u-toast-desc">{toast.description}</span>
          {/if}
        </div>
        {#if toast.actionLabel && toast.onAction}
          {@const run = toast.onAction}
          <Button
            size="sm"
            variant="ghost"
            icon={toast.actionLabel === 'Undo' ? 'undo' : undefined}
            onclick={() => {
              run();
              dismissToast(toast.id);
            }}>{toast.actionLabel}</Button
          >
        {/if}
        <Button
          size="sm"
          variant="ghost"
          icon="x"
          label="Dismiss"
          tooltip={false}
          onclick={() => dismissToast(toast.id)}
        />
        {#if toast.durationMs && toast.durationMs > 0}
          <span class="u-toast-time" style:animation-duration="{toast.durationMs}ms" aria-hidden="true"></span>
        {/if}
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
  .u-toast-viewport.is-sidebar {
    position: static;
    max-width: none;
    gap: 6px;
    margin-bottom: 8px;
  }
</style>
