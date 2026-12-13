<script lang="ts">
  import { brandColor, type BrandIcon } from '../brand/match.js';
  import { getKronosTheme } from '../platform/theme.svelte.js';

  /** One logo from the brand icon pack, in its brand colour or monochrome. */
  interface Props {
    icon: BrandIcon;
    size?: number;
    /** Brand colour (default) or the current text colour. */
    tone?: 'brand' | 'mono';
    class?: string;
  }
  let { icon, size = 20, tone = 'brand', class: className = '' }: Props = $props();

  const fill = $derived(tone === 'brand' ? (brandColor(icon, getKronosTheme() === 'light' ? 'light' : 'dark') ?? 'currentColor') : 'currentColor');
</script>

<svg class={['u-brand', className].filter(Boolean).join(' ')} width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={icon.title} fill={fill}>
  <path d={icon.path} />
</svg>
