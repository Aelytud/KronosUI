<script lang="ts">
  import { reveal } from '../platform/motion.js';
  import type { Snippet } from 'svelte';
  import type { HTMLInputAttributes } from 'svelte/elements';
  import { registerHotkey } from '../platform/hotkeys.svelte.js';
  import { stepValue } from '../platform/step.js';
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
    readonly = false,
    type,
    step,
    min,
    max,
    id,
    class: className = '',
    ...rest
  }: Props = $props();

  const fallbackId = $props.id();
  const inputId = $derived(id ?? `k-in-${fallbackId}`);
  let inputEl = $state<HTMLInputElement | null>(null);

  const steps = $derived(type === 'number');

  /** As if it was typed, so that bindings and handlers of the page hear about it. */
  function move(direction: 1 | -1): void {
    if (!inputEl || disabled || readonly) return;
    const next = String(stepValue(inputEl.value, direction, { step, min, max }));
    if (next === inputEl.value) return;
    inputEl.value = next;
    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // One step on press, more while it is held.
  let held: ReturnType<typeof setTimeout> | undefined;
  let before = '';
  function press(e: PointerEvent, direction: 1 | -1): void {
    if (e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    before = inputEl?.value ?? '';
    move(direction);
    const again = (): void => {
      move(direction);
      held = setTimeout(again, 70);
    };
    clearTimeout(held);
    held = setTimeout(again, 420);
  }
  function release(): void {
    if (held === undefined) return;
    clearTimeout(held);
    held = undefined;
    if (inputEl && inputEl.value !== before) inputEl.dispatchEvent(new Event('change', { bubbles: true }));
  }
  $effect(() => () => clearTimeout(held));

  function arrows(e: KeyboardEvent): void {
    if (!steps || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    move(e.key === 'ArrowUp' ? 1 : -1);
  }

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
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    onkeydown={arrows}
    class={[
      'u-input',
      steps ? 'has-steps' : '',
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
      {type}
      {step}
      {min}
      {max}
      {readonly}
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
    {#if steps && !readonly}
      <!-- The arrow keys do the same, so these are only for the pointer. -->
      <span class="u-steps" aria-hidden="true">
        {#each [1, -1] as const as direction (direction)}
          <button
            type="button"
            tabindex="-1"
            {disabled}
            onpointerdown={(e) => press(e, direction)}
            onpointerup={release}
            onpointercancel={release}
            onlostpointercapture={release}
          >
            <Icon name={direction > 0 ? 'chevron-up' : 'chevron-down'} size={12} />
          </button>
        {/each}
      </span>
    {/if}
  </div>
  {#if error}
    <span class="u-field-hint is-error" transition:reveal={{ off: Boolean(hint) }}>{error}</span>
  {:else if hint}
    <span class="u-field-hint">{hint}</span>
  {/if}
</div>
