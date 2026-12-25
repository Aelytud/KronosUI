<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { registerHotkey } from '../platform/hotkeys.svelte.js';
  import type { RailIconName } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import Tooltip from './Tooltip.svelte';

  interface Props extends Omit<HTMLButtonAttributes, 'class'> {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'warning' | 'danger-solid';
    size?: 'sm' | 'md';
    icon?: RailIconName;
    iconRight?: RailIconName;
    label?: string;
    shortcut?: string;
    tooltip?: string | false;
    loading?: boolean;
    block?: boolean;
    href?: string;
    /** For links. A new tab gets `rel="noopener"` by itself. */
    target?: string;
    rel?: string;
    download?: string | boolean;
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
    target,
    rel,
    download,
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

<!--
  Loading keeps the button's size and colour: the leading icon turns into the spinner, or, without
  an icon, the label stays in place (hidden) with the spinner over it. It is not disabled, so it
  does not flash pale; a second click is ignored.
-->
{#snippet content()}
  {#if loading && !icon}<span class="u-btn-busy" aria-hidden="true"><Icon name="spinner" /></span>{/if}
  {#if loading && icon}<Icon name="spinner" />{:else if icon}<Icon name={icon} />{/if}
  {#if children}<span class="u-btn-label">{@render children()}</span>{/if}
  {#if iconRight}<Icon name={iconRight} />{/if}
{/snippet}

{#snippet buttonNode()}
  {#if href}
    <a
      bind:this={btnEl}
      href={disabled ? undefined : href}
      {target}
      rel={rel ?? (target === '_blank' ? 'noopener' : undefined)}
      {download}
      class={classes}
      role={disabled ? 'link' : undefined}
      aria-label={label}
      aria-disabled={disabled || loading ? 'true' : undefined}
      aria-busy={loading || undefined}
      onclick={(e) => {
        if (disabled || loading) {
          e.preventDefault();
          return;
        }
        (onclick as ((e: MouseEvent) => void) | null | undefined)?.(e);
      }}
      {...rest as object}
    >
      {@render content()}
    </a>
  {:else}
    <button
      bind:this={btnEl}
      {type}
      class={classes}
      {disabled}
      aria-label={label}
      aria-busy={loading || undefined}
      aria-disabled={loading ? 'true' : undefined}
      onclick={(e) => {
        if (loading) {
          e.preventDefault();
          return;
        }
        onclick?.(e);
      }}
      {...rest}
    >
      {@render content()}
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
