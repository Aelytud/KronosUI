<script lang="ts" module>
  import type { BrandIcon } from '../brand/match.js';
  import type { IconName, RailIconName, SemanticColor } from '../platform/types.js';

  export interface ChoiceItem {
    id: string;
    title: string;
    description?: string;
    category?: string;
    icon?: IconName | RailIconName;
    /** Logo of the product, shown instead of the icon. */
    brand?: BrandIcon | null;
    color?: SemanticColor;
    badge?: string;
    meta?: string;
    disabled?: boolean;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import BrandMark from './BrandMark.svelte';
  import Icon from './Icon.svelte';
  import Input from './Input.svelte';
  import Segmented from './Segmented.svelte';

  /**
   * Cloudflare-style visual option grid: flat 1px-bordered rows with a bare
   * semantic icon, standard radio control, quiet metadata, and zero glow halos.
   */
  interface Props {
    items: ChoiceItem[];
    value: string;
    searchable?: boolean;
    searchPlaceholder?: string;
    filterByCategory?: boolean;
    columns?: 1 | 2 | 3;
    /** Heading above the choices. */
    label?: string;
    onchange?: (id: string) => void;
    /** Second click on the same choice, e.g. to go on right away. */
    onconfirm?: (id: string) => void;
    /** Picture (56 by 40) in front of the text. */
    art?: Snippet<[ChoiceItem]>;
    class?: string;
  }

  let {
    items,
    value = $bindable(''),
    searchable = true,
    searchPlaceholder = 'Filter options…',
    filterByCategory = true,
    columns = 2,
    label,
    onchange,
    onconfirm,
    art,
    class: className = ''
  }: Props = $props();

  let query = $state('');
  let category = $state('All');

  const categories = $derived.by(() => {
    const set = new Set<string>(['All']);
    for (const item of items) {
      if (item.category) set.add(item.category);
    }
    return Array.from(set).map((c) => ({ value: c, label: c }));
  });

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.description ?? '').toLowerCase().includes(q) ||
        (item.category ?? '').toLowerCase().includes(q) ||
        (item.badge ?? '').toLowerCase().includes(q)
      );
    });
  });

  function pick(item: ChoiceItem): void {
    if (item.disabled) return;
    value = item.id;
    onchange?.(item.id);
  }
</script>

<div class={['u-choice-wrap', className].filter(Boolean).join(' ')}>
  {#if label}<span class="u-field-label">{label}</span>{/if}
  {#if (searchable && items.length > 4) || (filterByCategory && categories.length > 2)}
    <div class="u-choice-bar">
      {#if filterByCategory && categories.length > 2}
        <Segmented
          value={category}
          items={categories}
          onchange={(v) => (category = v)}
        />
      {/if}
      {#if searchable && items.length > 4}
        <div class="u-choice-search">
          <Input bind:value={query} icon="search" placeholder={searchPlaceholder} />
        </div>
      {/if}
    </div>
  {/if}

  <div class={['u-choice-grid', `is-cols-${columns}`].filter(Boolean).join(' ')} role="radiogroup" aria-label={label}>
    {#each filtered as item (item.id)}
      {@const selected = value === item.id}
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        disabled={item.disabled}
        class={['u-choice-card', selected && 'is-selected', item.disabled && 'is-disabled', art && 'has-art'].filter(Boolean).join(' ')}
        style:--ch-c={item.color ? `var(--${item.color})` : undefined}
        onclick={() => pick(item)}
        ondblclick={() => onconfirm?.(item.id)}
      >
        {#if art}<span class="u-choice-art" aria-hidden="true">{@render art(item)}</span>{/if}
        <div class="u-choice-top">
          {#if item.brand || item.icon}
            <span class="u-choice-ico" aria-hidden="true">
              {#if item.brand}<BrandMark icon={item.brand} size={18} />{:else if item.icon}<Icon name={item.icon} size={16} />{/if}
            </span>
          {/if}
          <span class="u-choice-title">{item.title}</span>
          {#if item.category || item.badge}
            <span class="u-choice-tag">{[item.category, item.badge].filter(Boolean).join(' · ')}</span>
          {/if}
          <span class={['u-choice-radio', selected && 'is-on'].filter(Boolean).join(' ')} aria-hidden="true"></span>
        </div>

        {#if item.description}
          <div class="u-choice-desc">{item.description}</div>
        {/if}
        {#if item.meta}
          <div class="u-choice-meta">{item.meta}</div>
        {/if}
      </button>
    {/each}
  </div>
</div>
