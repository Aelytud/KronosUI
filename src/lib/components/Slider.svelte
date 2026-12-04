<script lang="ts">
  interface Props {
    label?: string;
    min?: number;
    max?: number;
    step?: number;
    value?: number;
    unit?: string;
    marks?: string[];
    format?: (v: number) => string;
    onchange?: (v: number) => void;
  }

  let {
    label,
    min = 0,
    max = 100,
    step = 1,
    value = $bindable(0),
    unit,
    marks,
    format,
    onchange
  }: Props = $props();

  const fallbackId = $props.id();
  const sliderId = $derived(`k-sl-${fallbackId}`);
  const pct = $derived(max > min ? `${((value - min) / (max - min)) * 100}%` : '0%');
  const display = $derived(format ? format(value) : String(value));
</script>

<div class="u-field">
  {#if label}
    <div class="u-slider-head">
      <label class="u-field-label" for={sliderId}>{label}</label>
      <span class="u-slider-value">
        <span class="u-ticker">{display}</span>
        {#if unit}<span class="u-slider-unit">{unit}</span>{/if}
      </span>
    </div>
  {/if}
  <input
    id={sliderId}
    type="range"
    class="u-slider"
    style:--pct={pct}
    {min}
    {max}
    {step}
    bind:value
    oninput={() => onchange?.(value)}
  />
  {#if marks && marks.length > 0}
    <div class="u-slider-marks" aria-hidden="true">
      {#each marks as mark, idx}
        {@const pos = marks.length === 1 ? 0 : (idx / (marks.length - 1)) * 100}
        <span
          style:left="{pos}%"
          style:transform={idx === 0 ? 'none' : idx === marks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)'}
        >
          {mark}
        </span>
      {/each}
    </div>
  {/if}
</div>
