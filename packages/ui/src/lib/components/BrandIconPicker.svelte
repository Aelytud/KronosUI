<script lang="ts">
  import { BRAND_ICONS, brandIcon, type BrandIcon } from '../brand/match.js';
  import BrandMark from './BrandMark.svelte';

  /**
   * Choose a logo from the brand icon pack. "Automatic" keeps the guess made from the app's
   * name and address (shown as the first tile), so most apps never need a choice.
   */
  interface Props {
    /** Chosen slug; null means automatic. */
    value?: string | null;
    /** What automatic would pick, shown in the first tile. */
    automatic?: BrandIcon | null;
    label?: string;
    onchange?: (slug: string | null) => void;
  }
  let { value = $bindable(null), automatic = null, label = 'Icon', onchange }: Props = $props();

  let query = $state('');
  const uid = $props.id();

  const shown = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return q ? BRAND_ICONS.filter((i) => i.title.toLowerCase().includes(q) || i.slug.includes(q) || i.aliases.some((a) => a.includes(q))) : BRAND_ICONS;
  });

  function set(next: string | null): void {
    value = next;
    onchange?.(next);
  }

  const current = $derived(brandIcon(value));
</script>

<div class="u-bip">
  <div class="u-bip-head">
    <span class="u-label" id="{uid}-label">{label}</span>
    <span class="u-bip-now">{current ? current.title : automatic ? `Automatic · ${automatic.title}` : 'Automatic · none found'}</span>
  </div>
  <input class="u-input u-bip-search" type="search" placeholder="Search {BRAND_ICONS.length} logos" aria-label="Search logos" bind:value={query} />
  <div class="u-bip-grid" role="radiogroup" aria-labelledby="{uid}-label">
    {#if !query}
      <button type="button" role="radio" aria-checked={value === null} class="u-bip-item" class:is-on={value === null} onclick={() => set(null)} title="Automatic">
        <span class="u-bip-mark">{#if automatic}<BrandMark icon={automatic} size={22} />{:else}<span class="u-bip-auto">A</span>{/if}</span>
        <span class="u-bip-name">Automatic</span>
      </button>
    {/if}
    {#each shown as icon (icon.slug)}
      <button type="button" role="radio" aria-checked={value === icon.slug} class="u-bip-item" class:is-on={value === icon.slug} onclick={() => set(icon.slug)} title={icon.title}>
        <span class="u-bip-mark"><BrandMark {icon} size={22} /></span>
        <span class="u-bip-name">{icon.title}</span>
      </button>
    {:else}
      <p class="u-bip-empty">No logo called “{query}”. Automatic falls back to the app's initials.</p>
    {/each}
  </div>
</div>
