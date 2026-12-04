<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    label: string;
    description?: string;
    checked?: boolean;
    disabled?: boolean;
    onchange?: (checked: boolean) => void;
  }

  let {
    label,
    description,
    checked = $bindable(false),
    disabled = false,
    onchange
  }: Props = $props();

  function handleChange(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;
    checked = input.checked;
    onchange?.(checked);
  }
</script>

<label class={['u-check', disabled ? 'is-disabled' : ''].filter(Boolean).join(' ')}>
  <input type="checkbox" {checked} {disabled} onchange={handleChange} />
  <span class="u-check-box" aria-hidden="true">
    <Icon name="check" />
  </span>
  <span class="u-check-text">
    <span class="u-check-label">{label}</span>
    {#if description}
      <span class="u-check-desc">{description}</span>
    {/if}
  </span>
</label>
