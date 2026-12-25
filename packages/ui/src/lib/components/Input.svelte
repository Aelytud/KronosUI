<script lang="ts">
  import { reveal } from '../platform/motion.js';
  import type { Snippet } from 'svelte';
  import type { HTMLInputAttributes } from 'svelte/elements';
  import { registerHotkey } from '../platform/hotkeys.svelte.js';
  import type { IconName } from '../platform/types.js';
  import Icon from './Icon.svelte';

  interface Props extends Omit<HTMLInputAttributes, 'class' | 'value'> {
    value?: string;
    hotkey?: string;
    label?: string;
    hint?: string;
    error?: string;
    optional?: boolean;
    mono?: boolean;
    icon?: IconName;
    suffix?: Snippet | string;
    /** The one field a page is about, e.g. its search. */
    large?: boolean;
    class?: string;
  }

  let {
    value = $bindable(''),
    hotkey,
    label,
    hint,
    error,
    optional = false,
    mono = false,
    icon,
    suffix,
    large = false,
    disabled = false,
    id,
    class: className = '',
    ...rest
  }: Props = $props();

  const fallbackId = $props.id();
  const inputId = $derived(id ?? `k-in-${fallbackId}`);
  let inputEl = $state<HTMLInputElement | null>(null);

  $effect(() => {
    if (!hotkey) return;
    return registerHotkey(
      hotkey,
      () => {
        inputEl?.focus();
        inputEl?.select();
      },
      { label: label ?? (rest.placeholder ? `Focus ${rest.placeholder}` : 'Focus input') }
    );
  });
</script>

<div class={['u-field', large ? 'is-large' : '', className].filter(Boolean).join(' ')}>
  {#if label}
    <label class="u-field-label" for={inputId}>
      <span>{label}</span>
      {#if optional}
        <span class="u-field-optional u-muted">(optional)</span>
      {/if}
    </label>
  {/if}
  <div
    class={[
      'u-input',
      error ? 'is-error' : '',
      disabled ? 'is-disabled' : ''
    ]
      .filter(Boolean)
      .join(' ')}
  >
    {#if icon}
      <Icon name={icon} />
    {/if}
    <input
      bind:this={inputEl}
      id={inputId}
      bind:value
      {disabled}
      class={mono ? 'is-mono' : ''}
      aria-invalid={error ? 'true' : undefined}
      {...rest}
    />
    {#if typeof suffix === 'string'}
      <span class="u-input-suffix">{suffix}</span>
    {:else if suffix}
      <span class="u-input-suffix">{@render suffix()}</span>
    {/if}
  </div>
  {#if error}
    <span class="u-field-hint is-error" transition:reveal={{ off: Boolean(hint) }}>{error}</span>
  {:else if hint}
    <span class="u-field-hint">{hint}</span>
  {/if}
</div>
