<script lang="ts">
  import type { RadioOption } from '../platform/types.js';

  interface Props {
    options: RadioOption[];
    label?: string;
    value?: string;
    inline?: boolean;
    name?: string;
    onchange?: (value: string) => void;
  }

  let {
    options,
    label,
    value = $bindable(''),
    inline = false,
    name,
    onchange
  }: Props = $props();

  const fallbackId = $props.id();
  const groupName = $derived(name ?? `k-rg-${fallbackId}`);

  function pick(next: string): void {
    value = next;
    onchange?.(next);
  }
</script>

<fieldset class={['u-radios', inline ? 'is-inline' : ''].filter(Boolean).join(' ')}>
  {#if label}
    <legend class="u-field-label">{label}</legend>
  {/if}
  {#each options as opt}
    <label class={['u-radio', opt.disabled ? 'is-disabled' : ''].filter(Boolean).join(' ')}>
      <input
        type="radio"
        name={groupName}
        value={opt.value}
        checked={value === opt.value}
        disabled={opt.disabled}
        onchange={() => pick(opt.value)}
      />
      <span class="u-radio-mark" aria-hidden="true"></span>
      <span class="u-check-text">
        <span class="u-check-label">{opt.label}</span>
        {#if opt.description}
          <span class="u-check-desc">{opt.description}</span>
        {/if}
      </span>
    </label>
  {/each}
</fieldset>
