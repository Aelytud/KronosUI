<script lang="ts">
  interface Props {
    label: string;
    description?: string;
    checked?: boolean;
    disabled?: boolean;
    /** Keep the label for screen readers only, e.g. inside a SettingRow. */
    hideLabel?: boolean;
    onchange?: (checked: boolean) => void;
  }

  let {
    label,
    description,
    checked = $bindable(false),
    disabled = false,
    hideLabel = false,
    onchange
  }: Props = $props();

  const fallbackId = $props.id();
  const switchId = $derived(`k-sw-${fallbackId}`);

  function toggle(): void {
    if (disabled) return;
    checked = !checked;
    onchange?.(checked);
  }
</script>

<div class={['u-switch-row', disabled ? 'is-disabled' : ''].filter(Boolean).join(' ')}>
  {#if !hideLabel}
    <label class="u-check-text" for={switchId}>
      <span class="u-check-label">{label}</span>
      {#if description}
        <span class="u-check-desc">{description}</span>
      {/if}
    </label>
  {/if}
  <button
    id={switchId}
    type="button"
    role="switch"
    aria-label={label}
    aria-checked={checked}
    {disabled}
    class={['u-switch', checked ? 'is-on' : ''].filter(Boolean).join(' ')}
    onclick={toggle}
  >
    <span class="u-switch-thumb" aria-hidden="true"></span>
  </button>
</div>
