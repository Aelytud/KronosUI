<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Dialog as BitsDialog } from 'bits-ui';
  import { isToast, topLayer } from '../platform/anchored.js';

  interface Props {
    title: string;
    description?: string;
    open?: boolean;
    inline?: boolean;
    maxWidth?: string;
    onclose?: () => void;
    footer?: Snippet;
    children?: Snippet;
  }

  let {
    title,
    description,
    open = $bindable(false),
    inline = false,
    maxWidth,
    onclose,
    footer,
    children
  }: Props = $props();

  let scrim = $state<HTMLElement | null>(null);
  $effect(() => (scrim ? topLayer(scrim, { modal: true }).destroy : undefined));

  function handleOpenChange(next: boolean): void {
    open = next;
    if (!next) onclose?.();
  }
</script>

{#if inline}
  {#if open}
    <div class="u-scrim is-inline">
      <div class="u-dialog" style:max-width={maxWidth} role="dialog" aria-modal="false">
        <h2 class="u-dialog-title">{title}</h2>
        {#if description}
          <p class="u-dialog-desc">{description}</p>
        {/if}
        {#if children}
          <div class="u-dialog-body">{@render children()}</div>
        {/if}
        {#if footer}
          <div class="u-dialog-foot">{@render footer()}</div>
        {/if}
      </div>
    </div>
  {/if}
{:else}
  <BitsDialog.Root {open} onOpenChange={handleOpenChange}>
    <BitsDialog.Portal>
      <BitsDialog.Overlay class="u-scrim" bind:ref={scrim}>
        <BitsDialog.Content class="u-dialog" onInteractOutside={(e) => isToast(e.target) && e.preventDefault()} style={maxWidth ? `max-width: ${maxWidth}` : undefined}>
          <BitsDialog.Title class="u-dialog-title">{title}</BitsDialog.Title>
          {#if description}
            <BitsDialog.Description class="u-dialog-desc">{description}</BitsDialog.Description>
          {/if}
          {#if children}
            <div class="u-dialog-body">{@render children()}</div>
          {/if}
          {#if footer}
            <div class="u-dialog-foot">{@render footer()}</div>
          {/if}
        </BitsDialog.Content>
      </BitsDialog.Overlay>
    </BitsDialog.Portal>
  </BitsDialog.Root>
{/if}
