<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { registerHotkey } from '../platform/hotkeys.svelte.js';
  import type { IconName } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import Tooltip from './Tooltip.svelte';

  interface Props extends Omit<HTMLButtonAttributes, 'class'> {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'warning' | 'danger-solid';
    size?: 'sm' | 'md';
    icon?: IconName;
    iconRight?: IconName;
    label?: string;
    shortcut?: string;
    tooltip?: string | false;
    loading?: boolean;
    block?: boolean;
    href?: string;
    class?: string;
    children?: Snippet;
  }

  let {
    variant = 'secondary',
    size = 'md',
    icon,
    iconRight,
    label,
    shortcut,
    tooltip,
    loading = false,
    block = false,
    href,
    disabled = false,
    type = 'button',
    class: className = '',
    onclick,
    children,
    ...rest
  }: Props = $props();

  let pressed = $state(false);
  let btnEl = $state<HTMLButtonElement | HTMLAnchorElement | null>(null);

  const isIconOnly = $derived(!children && Boolean(icon));
  const tipLabel = $derived(
    tooltip === false ? undefined : (tooltip ?? (isIconOnly ? label : undefined))
  );
  const showTip = $derived(tooltip !== false && Boolean(tipLabel || shortcut));

  $effect(() => {
    if (!shortcut) return;
    return registerHotkey(
      shortcut,
      () => {
        if (disabled || loading) return;
        pressed = true;
        window.setTimeout(() => {
          pressed = false;
        }, 140);
        btnEl?.click();
      },
      {
        label: label ?? (typeof tipLabel === 'string' ? tipLabel : undefined),
        when: () => !disabled && !loading
      }
    );
  });

  const classes = $derived(
    [
      'u-btn',
      `u-btn-${variant}`,
      size === 'sm' ? 'u-btn-sm' : '',
      isIconOnly ? 'u-btn-icon' : '',
      block ? 'u-btn-block' : '',
      loading ? 'is-loading' : '',
      pressed ? 'is-pressed' : '',
      className
    ]
      .filter(Boolean)
      .join(' ')
  );
</script>

{#snippet buttonNode()}
  {#if href}
    <a
      bind:this={btnEl}
      {href}
      class={classes}
      aria-label={label}
      aria-disabled={disabled || loading ? 'true' : undefined}
    >
      {#if loading}<Icon name="spinner" />{:else if icon}<Icon name={icon} />{/if}
      {#if children}{@render children()}{/if}
      {#if iconRight}<Icon name={iconRight} />{/if}
    </a>
  {:else}
    <button
      bind:this={btnEl}
      {type}
      class={classes}
      disabled={disabled || loading}
      aria-label={label}
      {onclick}
      {...rest}
    >
      {#if loading}<Icon name="spinner" />{:else if icon}<Icon name={icon} />{/if}
      {#if children}{@render children()}{/if}
      {#if iconRight}<Icon name={iconRight} />{/if}
    </button>
  {/if}
{/snippet}

{#if showTip}
  <Tooltip label={tipLabel} {shortcut} {block}>
    {@render buttonNode()}
  </Tooltip>
{:else}
  {@render buttonNode()}
{/if}
