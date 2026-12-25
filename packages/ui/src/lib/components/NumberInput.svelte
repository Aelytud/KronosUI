<script lang="ts">
  import { reveal } from '../platform/motion.js';
  import Icon from './Icon.svelte';
  interface Props {
    label?: string;
    hint?: string;
    error?: string;
    value?: number;
    step?: number;
    min?: number;
    max?: number;
    unit?: string;
    disabled?: boolean;
    onchange?: (value: number) => void;
  }

  let {
    label,
    hint,
    error,
    value = $bindable(0),
    step = 1,
    min,
    max,
    unit,
    disabled = false,
    onchange
  }: Props = $props();

  const fallbackId = $props.id();
  const inputId = $derived(`k-num-${fallbackId}`);

  function clamp(n: number): number {
    let v = n;
    if (min !== undefined && v < min) v = min;
    if (max !== undefined && v > max) v = max;
    return v;
  }

  function apply(next: number): void {
    if (Number.isNaN(next)) return;
    value = clamp(next);
    onchange?.(value);
  }
</script>

<div class="u-field">
  {#if label}
    <label class="u-field-label" for={inputId}>{label}</label>
  {/if}
  <div
    class={[
      'u-input',
      'u-number',
      error ? 'is-error' : '',
      disabled ? 'is-disabled' : ''
    ]
      .filter(Boolean)
      .join(' ')}
  >
    <button
      type="button"
      class="u-number-btn"
      aria-label="Decrease"
      disabled={disabled || (min !== undefined && value <= min)}
      onclick={() => apply(value - step)}
    >
      <Icon name="minus" size={14} />
    </button>
    <span class="u-number-value">
    <input
      id={inputId}
      type="number"
      class="is-mono"
      style:width="{Math.max(2, String(value).length) + 1}ch"
      {value}
      {step}
      {min}
      {max}
      {disabled}
      oninput={(e) => apply(Number((e.currentTarget as HTMLInputElement).value))}
    />
    {#if unit}
      <span class="u-input-suffix">{unit}</span>
    {/if}
    </span>
    <button
      type="button"
      class="u-number-btn"
      aria-label="Increase"
      disabled={disabled || (max !== undefined && value >= max)}
      onclick={() => apply(value + step)}
    >
      <Icon name="plus" size={14} />
    </button>
  </div>
  {#if error}
    <span class="u-field-hint is-error" transition:reveal={{ off: Boolean(hint) }}>{error}</span>
  {:else if hint}
    <span class="u-field-hint">{hint}</span>
  {/if}
</div>
