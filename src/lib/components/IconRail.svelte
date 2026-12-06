<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { RailIconName } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import Tooltip from './Tooltip.svelte';

  export interface RailItem {
    id?: string;
    icon: RailIconName;
    label: string;
    href?: string;
    active?: boolean;
    alert?: boolean;
    external?: boolean;
    onclick?: () => void;
  }

  interface Props {
    items: RailItem[];
    logo?: Snippet;
    footer?: Snippet;
  }

  let { items, logo, footer }: Props = $props();
</script>

<nav class="u-rail" aria-label="Applications">
  {#if logo}
    <div class="u-rail-logo">
      {@render logo()}
    </div>
  {/if}

  <div class="u-rail-items">
    {#each items as item}
      <Tooltip label={item.label} side="right">
        {#if item.href}
          <a
            href={item.href}
            rel={item.external ? 'noopener noreferrer' : undefined}
            aria-label={item.label}
            aria-current={item.active ? 'page' : undefined}
            class={['u-rail-item', item.active ? 'is-active' : ''].filter(Boolean).join(' ')}
          >
            {#if item.active}<span class="u-active-pill" aria-hidden="true"></span>{/if}
            <Icon name={item.icon} />
            {#if item.alert}
              <span class="u-rail-alert" aria-hidden="true"></span>
            {/if}
          </a>
        {:else}
          <button
            type="button"
            aria-label={item.label}
            aria-current={item.active ? 'page' : undefined}
            class={['u-rail-item', item.active ? 'is-active' : ''].filter(Boolean).join(' ')}
            onclick={item.onclick}
          >
            {#if item.active}<span class="u-active-pill" aria-hidden="true"></span>{/if}
            <Icon name={item.icon} />
            {#if item.alert}
              <span class="u-rail-alert" aria-hidden="true"></span>
            {/if}
          </button>
        {/if}
      </Tooltip>
    {/each}
  </div>

  {#if footer}
    <div class="u-rail-foot">
      {@render footer()}
    </div>
  {/if}
</nav>
