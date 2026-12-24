<script lang="ts">
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { scale } from 'svelte/transition';
  import { reducedMotion } from '../platform/motion.js';
  import type { SelectOption } from '../platform/types.js';
  import Icon from './Icon.svelte';

  interface Props {
    options: SelectOption[];
    value?: string;
    label?: string;
    /** Name for screen readers where no label is shown. */
    'aria-label'?: string;
    hint?: string;
    error?: string;
    placeholder?: string;
    mono?: boolean;
    disabled?: boolean;
    onchange?: (value: string) => void;
    class?: string;
  }

  let {
    options,
    value = $bindable(''),
    label,
    'aria-label': ariaLabel,
    hint,
    error,
    placeholder = 'Select…',
    mono = false,
    disabled = false,
    onchange,
    class: className = ''
  }: Props = $props();

  const fallbackId = $props.id();
  const triggerId = $derived(`k-sel-${fallbackId}`);
  let rootEl = $state<HTMLDivElement | null>(null);
  let open = $state(false);
  let activeIndex = $state(0);

  const selectedOption = $derived(options.find((opt) => opt.value === value));

  function selectOption(opt: SelectOption): void {
    if (opt.disabled) return;
    value = opt.value;
    onchange?.(opt.value);
    open = false;
  }

  function toggle(): void {
    if (disabled) return;
    open = !open;
    if (open) {
      const idx = options.findIndex((o) => o.value === value);
      activeIndex = idx >= 0 ? idx : 0;
    }
  }

  function dur(ms: number): number {
    return reducedMotion() ? 0 : ms;
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (disabled) return;
    if (!open && (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      toggle();
      return;
    }
    if (!open) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      open = false;
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % Math.max(options.length, 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex = (activeIndex - 1 + Math.max(options.length, 1)) % Math.max(options.length, 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      activeIndex = 0;
    } else if (event.key === 'End') {
      event.preventDefault();
      activeIndex = Math.max(options.length - 1, 0);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const opt = options[activeIndex];
      if (opt) selectOption(opt);
    }
  }

  $effect(() => {
    if (!open || typeof document === 'undefined') return;
    const onOutside = (e: MouseEvent) => {
      if (rootEl && e.target instanceof Node && !rootEl.contains(e.target)) {
        open = false;
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  });
</script>

<div class={['u-field', className].filter(Boolean).join(' ')}>
  {#if label}
    <label class="u-field-label" for={triggerId}>{label}</label>
  {/if}
  <div
    bind:this={rootEl}
    class={['u-dropdown', 'is-attached', open ? 'is-open' : ''].filter(Boolean).join(' ')}
  >
    <button
      aria-label={label ? undefined : ariaLabel}
      id={triggerId}
      type="button"
      class={[
        'u-input',
        'u-select',
        open ? 'is-open' : '',
        error ? 'is-error' : '',
        disabled ? 'is-disabled' : ''
      ]
        .filter(Boolean)
        .join(' ')}
      {disabled}
      aria-haspopup="listbox"
      aria-expanded={open}
      onclick={toggle}
      onkeydown={handleKeydown}
    >
      <span
        class={[
          'u-select-value',
          !selectedOption ? 'is-placeholder' : '',
          mono ? 'is-mono' : ''
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {selectedOption ? selectedOption.label : placeholder}
      </span>
      <Icon name="chevron-down" class="u-select-chev" />
    </button>

    {#if open}
      <div
        class={['u-menu', mono ? 'is-mono' : ''].filter(Boolean).join(' ')}
        role="listbox"
        in:scale={{ start: 0.96, opacity: 0, duration: dur(150), easing: cubicOut }}
        out:scale={{ start: 0.96, opacity: 0, duration: dur(100), easing: cubicIn }}
      >
        {#each options as opt, idx}
          {@const isSelected = opt.value === value}
          <button
            type="button"
            role="option"
            aria-selected={isSelected}
            disabled={opt.disabled}
            class={[
              'u-menu-item',
              isSelected ? 'is-selected' : '',
              idx === activeIndex ? 'is-highlighted' : ''
            ]
              .filter(Boolean)
              .join(' ')}
            onpointermove={() => {
              if (activeIndex !== idx) activeIndex = idx;
            }}
            onclick={() => selectOption(opt)}
          >
            <span class="u-menu-label">
              <span>{opt.label}</span>
              {#if opt.hint}
                <span class="u-menu-hint u-muted">{opt.hint}</span>
              {/if}
            </span>
            {#if isSelected}
              <span class="u-menu-check"><Icon name="check" /></span>
            {/if}
          </button>
        {/each}
      </div>
    {/if}
  </div>
  {#if error}
    <span class="u-field-hint is-error">{error}</span>
  {:else if hint}
    <span class="u-field-hint">{hint}</span>
  {/if}
</div>
