<script lang="ts">
  import { tick } from 'svelte';
  import { anchored, focusTrigger } from '../platform/anchored.js';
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
    // A time saved with a finer step stays visible and can be picked again.
    if (/^[0-5]\d$/.test(parts.m) && !out.includes(parts.m)) out.push(parts.m);
    return out.sort();
  });

  const parts = $derived.by(() => {
    const [h, m] = value.split(':');
    return { h: h ?? '09', m: m ?? '00' };
  });

  /** Opens the column at the chosen value. Waits until the panel is painted, before that nothing scrolls. */
  function atChosen(col: HTMLElement): void {
    void tick().then(() => {
      const on = col.querySelector<HTMLElement>('.is-on');
      if (!on) return;
      // Offsets, not rectangles: the panel is still growing into place.
      const top = on.offsetTop - (col.firstElementChild as HTMLElement).offsetTop;
      col.scrollTo({ top: top - (col.clientHeight - on.offsetHeight) / 2, behavior: 'instant' });
    });
  }

  function updatePart(nextH: string, nextM: string): void {
    const formatted = `${nextH}:${nextM}`;
    value = formatted;
    onchange?.(formatted);
  }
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
      <span class="u-select-value">{value} {zone}</span>
      <Icon name="chevron-down" class="u-select-chev" />
    </button>

    {#if open}
      <div use:anchored={{ onclose: () => (open = false) }} class="u-pop u-time-panel">
        <div class="u-time-head">
          <span>Hour</span>
          <span>Minute</span>
        </div>
        <div class="u-time">
          <div class="u-time-col" use:atChosen>
            {#each hours as h}
              <button
                type="button"
                class={['u-time-opt', parts.h === h ? 'is-on' : ''].filter(Boolean).join(' ')}
                aria-pressed={parts.h === h}
                onclick={() => updatePart(h, parts.m)}
              >
                {h}
              </button>
            {/each}
          </div>
          <div class="u-time-col" use:atChosen>
            {#each minutes as m}
              <button
                type="button"
                class={['u-time-opt', parts.m === m ? 'is-on' : ''].filter(Boolean).join(' ')}
                aria-pressed={parts.m === m}
                onclick={() => updatePart(parts.h, m)}
              >
                {m}
              </button>
            {/each}
          </div>
        </div>
        <div class="u-pop-foot">
          <span class="u-muted u-mono" style:font-size="12px">{zone}</span>
          <Button size="sm" variant="primary" onclick={() => { open = false; focusTrigger(rootEl); }}>Done</Button>
        </div>
      </div>
    {/if}
  </div>
  {#if hint}
    <span class="u-field-hint">{hint}</span>
  {/if}
</div>
