<script lang="ts">
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';

  interface Props {
    label?: string;
    hint?: string;
    value?: string;
    step?: number;
    zone?: string;
    onchange?: (hhmm: string) => void;
  }

  let {
    label,
    hint,
    value = $bindable('09:00'),
    step = 15,
    zone = 'CET',
    onchange
  }: Props = $props();

  const fallbackId = $props.id();
  const triggerId = $derived(`k-tp-${fallbackId}`);
  let rootEl = $state<HTMLDivElement | null>(null);
  let open = $state(false);

  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  const minutes = $derived.by(() => {
    const out: string[] = [];
    for (let m = 0; m < 60; m += Math.max(1, step)) {
      out.push(String(m).padStart(2, '0'));
    }
    return out;
  });

  const parts = $derived.by(() => {
    const [h, m] = value.split(':');
    return { h: h ?? '09', m: m ?? '00' };
  });

  function updatePart(nextH: string, nextM: string): void {
    const formatted = `${nextH}:${nextM}`;
    value = formatted;
    onchange?.(formatted);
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
    class={['u-dropdown', 'is-attached', 'u-time-drop', open ? 'is-open' : ''].filter(Boolean).join(' ')}
  >
    <button
      id={triggerId}
      type="button"
      class={['u-input', 'u-select', open ? 'is-open' : ''].filter(Boolean).join(' ')}
      aria-expanded={open}
      onclick={() => (open = !open)}
    >
      <span class="u-select-value is-mono">{value} {zone}</span>
      <Icon name="chevron-down" class="u-select-chev" />
    </button>

    {#if open}
      <div class="u-pop u-time-panel">
        <div class="u-time-head">
          <span>Hour</span>
          <span>Minute</span>
        </div>
        <div class="u-time">
          <div class="u-time-col">
            {#each hours as h}
              <button
                type="button"
                class={['u-time-opt', parts.h === h ? 'is-on' : ''].filter(Boolean).join(' ')}
                onclick={() => updatePart(h, parts.m)}
              >
                {h}
              </button>
            {/each}
          </div>
          <div class="u-time-col">
            {#each minutes as m}
              <button
                type="button"
                class={['u-time-opt', parts.m === m ? 'is-on' : ''].filter(Boolean).join(' ')}
                onclick={() => updatePart(parts.h, m)}
              >
                {m}
              </button>
            {/each}
          </div>
        </div>
        <div class="u-pop-foot">
          <span class="u-muted u-mono" style:font-size="12px">{zone}</span>
          <Button size="sm" variant="primary" onclick={() => (open = false)}>Done</Button>
        </div>
      </div>
    {/if}
  </div>
  {#if hint}
    <span class="u-field-hint">{hint}</span>
  {/if}
</div>
