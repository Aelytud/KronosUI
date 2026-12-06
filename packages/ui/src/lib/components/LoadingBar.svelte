<script lang="ts">
  interface Props {
    value?: number;
    label?: string;
    class?: string;
  }

  let { value, label = 'Loading', class: className = '' }: Props = $props();
  const isDeterminate = $derived(value !== undefined);
  const clamped = $derived(value === undefined ? 0 : Math.min(100, Math.max(0, value)));
</script>

<div
  role="progressbar"
  aria-label={label}
  aria-valuenow={isDeterminate ? clamped : undefined}
  aria-valuemin={isDeterminate ? 0 : undefined}
  aria-valuemax={isDeterminate ? 100 : undefined}
  class={[
    'u-loadbar',
    isDeterminate ? 'is-det' : 'is-indet',
    className
  ]
    .filter(Boolean)
    .join(' ')}
>
  <div class="u-loadbar-fill" style:width={isDeterminate ? `${clamped}%` : undefined}></div>
</div>
