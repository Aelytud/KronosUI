<script lang="ts">
  import { reveal } from '../platform/motion.js';
  import type { HTMLTextareaAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLTextareaAttributes, 'class' | 'value'> {
    value?: string;
    label?: string;
    hint?: string;
    error?: string;
    optional?: boolean;
    mono?: boolean;
    class?: string;
  }

  let {
    value = $bindable(''),
    label,
    hint,
    error,
    optional = false,
    mono = false,
    disabled = false,
    maxlength,
    rows = 4,
    id,
    class: className = '',
    ...rest
  }: Props = $props();

  const fallbackId = $props.id();
  const fieldId = $derived(id ?? `k-ta-${fallbackId}`);
</script>

<div class={['u-field', className].filter(Boolean).join(' ')}>
  {#if label}
    <label class="u-field-label" for={fieldId}>
      <span>{label}</span>
      {#if optional}
        <span class="u-field-optional u-muted">(optional)</span>
      {/if}
    </label>
  {/if}
  <div
    class={[
      'u-input',
      'u-textarea',
      error ? 'is-error' : '',
      disabled ? 'is-disabled' : ''
    ]
      .filter(Boolean)
      .join(' ')}
  >
    <textarea
      id={fieldId}
      bind:value
      {rows}
      {maxlength}
      {disabled}
      class={mono ? 'is-mono' : ''}
      aria-invalid={error ? 'true' : undefined}
      {...rest}
    ></textarea>
    {#if maxlength !== undefined}
      <span class="u-textarea-count">{value.length} / {maxlength}</span>
    {/if}
  </div>
  {#if error}
    <span class="u-field-hint is-error" transition:reveal={{ off: Boolean(hint) }}>{error}</span>
  {:else if hint}
    <span class="u-field-hint">{hint}</span>
  {/if}
</div>
