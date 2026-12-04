<script lang="ts">
  import type { Snippet } from 'svelte';
  import { registerHotkey } from '../platform/hotkeys.svelte.js';
  import Count from './Count.svelte';
  import Tooltip from './Tooltip.svelte';

  interface Props {
    href?: string;
    active?: boolean;
    count?: number;
    shortcut?: string;
    label?: string;
    onclick?: () => void;
    children?: Snippet;
  }

  let {
    href,
    active = false,
    count,
    shortcut,
    label,
    onclick,
    children
  }: Props = $props();

  let el = $state<HTMLAnchorElement | HTMLButtonElement | null>(null);

  $effect(() => {
    if (!shortcut) return;
    return registerHotkey(
      shortcut,
      () => {
        el?.click();
      },
      { label: label ?? 'Navigate', group: 'Go to' }
    );
  });
</script>

{#snippet itemContent()}
  <span class="u-nav-label">
    {#if children}{@render children()}{:else if label}{label}{/if}
  </span>
  {#if count !== undefined}
    <Count>{count}</Count>
  {/if}
{/snippet}

{#snippet itemNode()}
  {#if href}
    <a
      bind:this={el}
      {href}
      aria-current={active ? 'page' : undefined}
      class={['u-nav-item', active ? 'is-active' : ''].filter(Boolean).join(' ')}
      onclick={onclick}
    >
      {@render itemContent()}
    </a>
  {:else}
    <button
      bind:this={el}
      type="button"
      aria-current={active ? 'page' : undefined}
      class={['u-nav-item', active ? 'is-active' : ''].filter(Boolean).join(' ')}
      onclick={onclick}
    >
      {@render itemContent()}
    </button>
  {/if}
{/snippet}

{#if shortcut}
  <Tooltip {label} {shortcut} side="right" block>
    {@render itemNode()}
  </Tooltip>
{:else}
  {@render itemNode()}
{/if}
