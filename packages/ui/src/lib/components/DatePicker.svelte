<script lang="ts">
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
  }

  $effect(() => {
    if (!open || typeof document === 'undefined') return;
    const onOut = (e: MouseEvent) => {
      if (rootEl && e.target instanceof Node && !rootEl.contains(e.target)) open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') open = false;
    };
    document.addEventListener('mousedown', onOut);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOut);
      document.removeEventListener('keydown', onKey);
    };
  });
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
      <span class={['u-select-value', 'is-mono', !value ? 'is-placeholder' : ''].filter(Boolean).join(' ')}>
        {value ? toIso(value) : 'YYYY-MM-DD'}
      </span>
      <Icon name="chevron-down" class="u-select-chev" />
    </button>

    {#if open}
      <div class="u-pop u-date-panel">
        <Calendar {value} {today} {min} {max} onpick={handlePick} />
      </div>
    {/if}
  </div>
  {#if error}
    <span class="u-field-hint is-error">{error}</span>
  {:else if hint}
    <span class="u-field-hint">{hint}</span>
  {/if}
</div>
