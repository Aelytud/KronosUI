<script lang="ts">
  import { BRAND_COLORS } from '../brand/colors.js';
  import { brandColor, type BrandIcon } from '../brand/match.js';
  import { getKronosTheme } from '../platform/theme.svelte.js';

  /** One logo from the brand icon pack, in its brand colours or monochrome. */
  interface Props {
    icon: BrandIcon;
    size?: number;
    /** Brand colours (default) or the current text colour. */
    tone?: 'brand' | 'mono';
    class?: string;
  }
  let { icon, size = 20, tone = 'brand', class: className = '' }: Props = $props();

  const fill = $derived(tone === 'brand' ? (brandColor(icon, getKronosTheme() === 'light' ? 'light' : 'dark') ?? 'currentColor') : 'currentColor');
  const paint = $derived(tone === 'brand' ? BRAND_COLORS[icon.slug] : undefined);
  const uid = $props.id();
</script>

<svg class={['u-brand', className].filter(Boolean).join(' ')} width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={icon.title} fill={fill}>
  {#if paint && 'parts' in paint}
    {#each paint.parts as [color, d], i (i)}<path {d} fill={color} />{/each}
  {:else if paint}
    <linearGradient id="{uid}-g" x1="0.85" y1="0" x2="0.2" y2="1">{#each paint.gradient as color, i (i)}<stop offset={i / (paint.gradient.length - 1)} stop-color={color} />{/each}</linearGradient>
    <path d={icon.path} fill="url(#{uid}-g)" />
  {:else}
    <path d={icon.path} />
  {/if}
</svg>
