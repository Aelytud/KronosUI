<script lang="ts" module>
  export interface RangeOption {
    value: string;
    label: string;
    /** Short form for the trigger, e.g. "24 h". Defaults to label. */
    short?: string;
    shortcut?: string;
  }

  export const DEFAULT_REFRESH: { value: number; label: string }[] = [
    { value: 0, label: 'Off' },
    { value: 10, label: '10 s' },
    { value: 30, label: '30 s' },
    { value: 60, label: '1 min' },
    { value: 300, label: '5 min' }
  ];
</script>

<script lang="ts">
  import type { MenuItem } from '../platform/types.js';
  import Button from './Button.svelte';
  import Dropdown from './Dropdown.svelte';

  /**
   * Grafana-style time control: one range menu with the auto-refresh
   * interval in the same list, plus a refresh button that spins nothing
   * and dips while a refresh runs.
   */
  interface Props {
    options: RangeOption[];
    value: string;
    refresh?: number;
    refreshOptions?: { value: number; label: string }[] | false;
    refreshing?: boolean;
    onchange?: (value: string) => void;
    onrefreshchange?: (seconds: number) => void;
    onrefresh?: () => void;
  }

  let {
    options,
    value,
    refresh = 0,
    refreshOptions = DEFAULT_REFRESH,
    refreshing = false,
    onchange,
    onrefreshchange,
    onrefresh
  }: Props = $props();

  const current = $derived(options.find((o) => o.value === value));
  const refreshLabel = $derived(
    refreshOptions ? refreshOptions.find((r) => r.value === refresh)?.label : undefined
  );

  const items = $derived<MenuItem[]>([
    { heading: 'Time range' },
    ...options.map((o) => ({
      label: o.label,
      shortcut: o.shortcut,
      checked: o.value === value,
      onSelect: () => onchange?.(o.value)
    })),
    ...(refreshOptions
      ? [
          { separator: true },
          { heading: 'Auto refresh' },
          ...refreshOptions.map((r) => ({
            label: r.label,
            checked: r.value === refresh,
            onSelect: () => onrefreshchange?.(r.value)
          }))
        ]
      : [])
  ]);
</script>

<div class="u-range-picker">
  <Dropdown {items} align="end">
    {#snippet trigger({ toggle })}
      <Button variant="secondary" iconRight="chevron-down" onclick={toggle} tooltip={false}>
        {(current?.short ?? current?.label ?? value) + (refreshOptions && refresh ? `, every ${refreshLabel}` : '')}
      </Button>
    {/snippet}
  </Dropdown>
  {#if onrefresh}
    <Button
      variant="secondary"
      icon="refresh"
      label={refreshing ? 'Refreshing' : 'Refresh'}
      shortcut="r"
      loading={refreshing}
      class={refreshing ? 'is-spinning' : ''}
      onclick={onrefresh}
    />
  {/if}
</div>
