<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Dialog as BitsDialog } from 'bits-ui';
  import { isToast, topLayer } from '../platform/anchored.js';

  /**
   * A sheet that slides in from the side: details, edit forms and settings that should
   * keep the page behind in view. Modal, focus-trapped, closes on Escape and scrim click.
   * With `modal={false}` the page stays bright and usable, for settings that show at once.
   */
  interface Props {
    title: string;
    description?: string;
    open?: boolean;
    side?: 'right' | 'left';
    size?: 'sm' | 'md' | 'lg' | 'xl';
    width?: string;
    modal?: boolean;
    /** On phones: fills the screen, or comes up from the bottom and leaves the top of the page in view. */
    phone?: 'full' | 'bottom';
    onclose?: () => void;
    /** Right side of the header, next to the close button. */
    actions?: Snippet;
    footer?: Snippet;
    children?: Snippet;
  }

  const SIZE_WIDTH: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
    sm: 'var(--drawer-sm)',
    md: 'var(--drawer-md)',
    lg: 'var(--drawer-lg)',
    xl: 'var(--drawer-xl)'
  };

  let {
    title,
    description,
    open = $bindable(false),
    side = 'right',
    size = 'md',
    width,
    modal = true,
    phone = 'full',
    onclose,
    actions,
    footer,
    children
  }: Props = $props();

  const resolvedWidth = $derived(width ?? SIZE_WIDTH[size]);

  let scrim = $state<HTMLElement | null>(null);
  let sheet = $state<HTMLElement | null>(null);
  $effect(() => (scrim ? topLayer(scrim).destroy : undefined));
  $effect(() => (sheet ? topLayer(sheet, { modal }).destroy : undefined));
  $effect(() => {
    if (sheet && !modal) sheet.setAttribute('aria-modal', 'false');
  });

  function handleOpenChange(next: boolean): void {
    open = next;
    if (!next) onclose?.();
  }
</script>

<BitsDialog.Root {open} onOpenChange={handleOpenChange}>
  <BitsDialog.Portal>
    {#if modal}<BitsDialog.Overlay class="u-drawer-scrim" bind:ref={scrim} />{/if}
    <BitsDialog.Content bind:ref={sheet} trapFocus={modal} preventScroll={modal} onInteractOutside={(e) => (!modal || isToast(e.target)) && e.preventDefault()} class={`u-drawer is-${side}${phone === 'bottom' ? ' is-phone-bottom' : ''}`} style={`--drawer-w: ${resolvedWidth}`}>
      <header class="u-drawer-head">
        <div class="u-drawer-titles">
          <BitsDialog.Title class="u-drawer-title">{title}</BitsDialog.Title>
          {#if description}
            <BitsDialog.Description class="u-drawer-desc">{description}</BitsDialog.Description>
          {/if}
        </div>
        {#if actions}{@render actions()}{/if}
        <BitsDialog.Close class="u-drawer-close" aria-label="Close">
          <svg viewBox="0 0 256 256" class="u-icon" aria-hidden="true"><path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z" fill="currentColor" stroke="none" /></svg>
        </BitsDialog.Close>
      </header>
      <div class="u-drawer-body">
        {#if children}{@render children()}{/if}
      </div>
      {#if footer}
        <footer class="u-drawer-foot">{@render footer()}</footer>
      {/if}
    </BitsDialog.Content>
  </BitsDialog.Portal>
</BitsDialog.Root>
