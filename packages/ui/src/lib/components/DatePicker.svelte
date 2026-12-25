<script lang="ts">
  import { reveal } from '../platform/motion.js';
  import { anchored, focusTrigger } from '../platform/anchored.js';
  import Calendar from './Calendar.svelte';
  import Icon from './Icon.svelte';

  interface Props {
    label?: string;
    hint?: string;
    error?: string;
    value?: Date | null;
    today?: Date;
    min?: Date;
    max?: Date;
    onchange?: (date: Date) => void;
  }

  let {
    label,
    hint,
    error,
    value = $bindable(null),
    today = new Date(),
    min,
    max,
    onchange
  }: Props = $props();

  const fallbackId = $props.id();
  const triggerId = $derived(`k-dp-${fallbackId}`);
  let rootEl = $state<HTMLDivElement | null>(null);
  let open = $state(false);

  function toIso(d: Date | null): string {
    if (!d) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function handlePick(d: Date): void {
    value = d;
    onchange?.(d);
    open = false;
    focusTrigger(rootEl);
  }
</script>

<div class="u-field">
  {#if label}
    <label class="u-field-label" for={triggerId}>{label}</label>
  {/if}
  <div
    bind:this={rootEl}
    class={['u-dropdown', 'is-attached', 'u-date-drop', open ? 'is-open' : ''].filter(Boolean).join(' ')}
  >
    <button
      id={triggerId}
      type="button"
      class={['u-input', 'u-select', open ? 'is-open' : '', error ? 'is-error' : ''].filter(Boolean).join(' ')}
      aria-expanded={open}
      onclick={() => (open = !open)}
    >
      <span class={['u-select-value', !value ? 'is-placeholder' : ''].filter(Boolean).join(' ')}>
        {value ? toIso(value) : 'YYYY-MM-DD'}
      </span>
      <Icon name="chevron-down" class="u-select-chev" />
    </button>

    {#if open}
      <div use:anchored={{ onclose: () => (open = false) }} class="u-pop u-date-panel">
        <Calendar {value} {today} {min} {max} onpick={handlePick} />
      </div>
    {/if}
  </div>
  {#if error}
    <span class="u-field-hint is-error" transition:reveal={{ off: Boolean(hint) }}>{error}</span>
  {:else if hint}
    <span class="u-field-hint">{hint}</span>
  {/if}
</div>
