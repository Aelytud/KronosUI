<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * Canonical page wrapper inside KronosShell: enforces uniform gutters,
   * body spacing, narrow settings width (980px), and optional right-hand
   * Inspector split layout.
   */
  interface Props {
    variant?: 'default' | 'board' | 'settings' | 'split';
    header?: Snippet;
    inspector?: Snippet;
    footer?: Snippet;
    children?: Snippet;
    class?: string;
  }

  let {
    variant = 'default',
    header,
    inspector,
    footer,
    children,
    class: className = ''
  }: Props = $props();

  const isSplit = $derived(variant === 'split' || Boolean(inspector));
  const bodyClass = $derived(variant === 'board' ? 'u-board' : 'u-main-body');
</script>

{#if isSplit}
  <div class={['u-page-split', className].filter(Boolean).join(' ')}>
    <div class="u-main-col">
      {#if header}{@render header()}{/if}
      <div class={bodyClass}>
        {#if children}{@render children()}{/if}
      </div>
      {#if footer}{@render footer()}{/if}
    </div>
    {#if inspector}{@render inspector()}{/if}
  </div>
{:else}
  <div
    class={['u-main-col', variant === 'settings' && 'is-narrow', className]
      .filter(Boolean)
      .join(' ')}
  >
    {#if header}{@render header()}{/if}
    <div class={bodyClass}>
      {#if children}{@render children()}{/if}
    </div>
    {#if footer}{@render footer()}{/if}
  </div>
{/if}
