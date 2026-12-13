<script lang="ts" module>
  import type { RailIconName } from '../platform/types.js';

  export interface SubNavItem {
    id: string;
    label: string;
    href?: string;
    icon?: RailIconName;
    count?: number;
    disabled?: boolean;
  }
</script>

<script lang="ts">
  import type { IconName } from '../platform/types.js';
  import Count from './Count.svelte';
  import Icon from './Icon.svelte';

  interface Props {
    items: SubNavItem[];
    active?: string;
    orientation?: 'horizontal' | 'vertical';
    onchange?: (id: string) => void;
    class?: string;
  }

  let {
    items,
    active = $bindable(),
    orientation = 'horizontal',
    onchange,
    class: className = ''
  }: Props = $props();

  const current = $derived(active ?? items[0]?.id ?? '');

  function pick(item: SubNavItem): void {
    if (item.disabled) return;
    active = item.id;
    onchange?.(item.id);
  }
</script>

<nav
  class={['u-subnav', orientation === 'vertical' ? 'is-vertical' : 'is-horizontal', className]
    .filter(Boolean)
    .join(' ')}
  aria-label="Section navigation"
>
  {#each items as item (item.id)}
    {@const isOn = item.id === current}
    {#if item.href}
      <a
        href={item.disabled ? undefined : item.href}
        aria-current={isOn ? 'page' : undefined}
        aria-disabled={item.disabled || undefined}
        class={['u-subnav-item', isOn ? 'is-active' : '', item.disabled ? 'is-disabled' : '']
          .filter(Boolean)
          .join(' ')}
        onclick={(e) => {
          if (item.disabled) e.preventDefault();
          else pick(item);
        }}
      >
        {#if item.icon}<Icon name={item.icon as IconName} size={15} />{/if}
        <span>{item.label}</span>
        {#if item.count !== undefined}<Count>{item.count}</Count>{/if}
      </a>
    {:else}
      <button
        type="button"
        disabled={item.disabled}
        aria-current={isOn ? 'page' : undefined}
        class={['u-subnav-item', isOn ? 'is-active' : ''].filter(Boolean).join(' ')}
        onclick={() => pick(item)}
      >
        {#if item.icon}<Icon name={item.icon as IconName} size={15} />{/if}
        <span>{item.label}</span>
        {#if item.count !== undefined}<Count>{item.count}</Count>{/if}
      </button>
    {/if}
  {/each}
</nav>
