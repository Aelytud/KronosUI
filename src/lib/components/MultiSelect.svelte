<script lang="ts">
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { scale } from 'svelte/transition';
  import { reducedMotion } from '../platform/motion.js';
  import type { SelectOption } from '../platform/types.js';
  import Icon from './Icon.svelte';

  interface Props {
    options: SelectOption[];
    value?: string[];
    label?: string;
    optional?: boolean;
    hint?: string;
    placeholder?: string;
    mono?: boolean;
    disabled?: boolean;
    onchange?: (value: string[]) => void;
    class?: string;
  }

  let {
    options,
    value = $bindable([]),
    label,
    optional = false,
    hint,
    placeholder = 'Select options…',
    mono = false,
    disabled = false,
    onchange,
    class: className = ''
  }: Props = $props();

  const fallbackId = $props.id();
  const triggerId = $derived(`k-ms-${fallbackId}`);
  let rootEl = $state<HTMLDivElement | null>(null);
  let open = $state(false);
  let activeIndex = $state(-1);

  function dur(ms: number): number {
    return reducedMotion() ? 0 : ms;
  }

  const selectedLabels = $derived(
    options.filter((o) => value.includes(o.value)).map((o) => o.label)
  );

  const displayText = $derived.by(() => {
    if (selectedLabels.length === 0) return placeholder;
    if (selectedLabels.length <= 2) return selectedLabels.join(', ');
    return `${selectedLabels.slice(0, 2).join(', ')} +${selectedLabels.length - 2}`;
  });

  function toggleValue(val: string): void {
    const next = value.includes(val) ? value.filter((v) => v !== val) : [...value, val];
    value = next;
    onchange?.(next);
  }

  function selectAll(): void {
    const next = options.filter((o) => !o.disabled).map((o) => o.value);
    value = next;
    onchange?.(next);
  }

  function clearAll(): void {
    value = [];
    onchange?.([]);
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (disabled) return;
    if (!open && (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      open = true;
      activeIndex = 0;
      return;
    }
    if (!open) return;
    if (event.key === 'ArrowDown') {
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
    } else if (event.key === 'Enter' || event.key === ' ') {
      const opt = options[activeIndex];
      if (opt && !opt.disabled) {
        event.preventDefault();
        toggleValue(opt.value);
      }
    }
  }

  $effect(() => {
    if (!open || typeof document === 'undefined') return;
    const onOutside = (e: MouseEvent) => {
      if (rootEl && e.target instanceof Node && !rootEl.contains(e.target)) {
        open = false;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') open = false;
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  });
</script>

<div class={['u-field', className].filter(Boolean).join(' ')}>
  {#if label}
    <label class="u-field-label" for={triggerId}>
      {label}
      {#if optional}
        <span class="u-field-optional u-muted">(optional)</span>
      {/if}
    </label>
  {/if}
  <div
    bind:this={rootEl}
    class={['u-dropdown', 'is-attached', open ? 'is-open' : ''].filter(Boolean).join(' ')}
  >
    <button
      id={triggerId}
      type="button"
      class={[
        'u-input',
        'u-select',
        open ? 'is-open' : '',
        disabled ? 'is-disabled' : ''
      ]
        .filter(Boolean)
        .join(' ')}
      {disabled}
      aria-haspopup="listbox"
      aria-expanded={open}
      onclick={() => {
        if (disabled) return;
        open = !open;
        if (open) activeIndex = 0;
      }}
      onkeydown={handleKeydown}
    >
      <span
        class={[
          'u-select-value',
          selectedLabels.length === 0 ? 'is-placeholder' : '',
          mono ? 'is-mono' : ''
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {displayText}
      </span>
      <Icon name="chevron-down" class="u-select-chev" />
    </button>

    {#if open}
      <div
        class={['u-menu', mono ? 'is-mono' : ''].filter(Boolean).join(' ')}
        role="listbox"
        aria-multiselectable="true"
        in:scale={{ start: 0.96, opacity: 0, duration: dur(150), easing: cubicOut }}
        out:scale={{ start: 0.96, opacity: 0, duration: dur(100), easing: cubicIn }}
      >
        {#each options as opt, idx}
          {@const checked = value.includes(opt.value)}
          <button
            type="button"
            role="option"
            aria-selected={checked}
            disabled={opt.disabled}
            class={['u-menu-item', idx === activeIndex ? 'is-highlighted' : ''].filter(Boolean).join(' ')}
            onpointermove={() => {
              if (activeIndex !== idx) activeIndex = idx;
            }}
            onclick={() => toggleValue(opt.value)}
          >
            <span class={['u-check-box', 'u-check-box-sm', checked ? 'is-on' : ''].filter(Boolean).join(' ')}>
              <Icon name="check" />
            </span>
            <span class="u-menu-label">
              <span>{opt.label}</span>
              {#if opt.hint}
                <span class="u-menu-hint u-muted">{opt.hint}</span>
              {/if}
            </span>
          </button>
        {/each}
        <div class="u-menu-sep" role="separator"></div>
        <div class="u-menu-foot">
          <button type="button" class="u-link-btn" onclick={selectAll}>Select all</button>
          <button type="button" class="u-link-btn" onclick={clearAll}>Clear</button>
        </div>
      </div>
    {/if}
  </div>
  {#if hint}
    <span class="u-field-hint">{hint}</span>
  {/if}
</div>
