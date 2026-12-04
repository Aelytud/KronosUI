<script lang="ts">
  import type { SelectOption } from '../platform/types.js';
  import Icon from './Icon.svelte';

  interface Props {
    options: SelectOption[];
    value?: string[];
    label?: string;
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
    <label class="u-field-label" for={triggerId}>{label}</label>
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
      onclick={() => !disabled && (open = !open)}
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
      <div class={['u-menu', mono ? 'is-mono' : ''].filter(Boolean).join(' ')} role="listbox" aria-multiselectable="true">
        {#each options as opt}
          {@const checked = value.includes(opt.value)}
          <button
            type="button"
            role="option"
            aria-selected={checked}
            disabled={opt.disabled}
            class="u-menu-item"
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
