<script lang="ts" module>
  /** Addresses that failed once; skipped for the rest of the visit. */
  const failed = new Set<string>();
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { BrandIcon } from '../brand/match.js';
  import type { RailIconName } from '../platform/types.js';
  import { getKronosTheme } from '../platform/theme.svelte.js';
  import BrandMark from './BrandMark.svelte';
  import Icon from './Icon.svelte';

  /**
   * Logo of an app, a template or a game: the first picture that loads, then the brand mark, then
   * a line icon for what the thing is. Letters are not a logo.
   */
  interface Props {
    /** Addresses to try in order. */
    sources?: string[];
    brand?: BrandIcon | null;
    /** Last resort. */
    icon?: RailIconName;
    /** Replaces brand mark and icon. */
    fallback?: Snippet;
    size?: number;
    /** Square box around the logo in px; 0 for none. */
    box?: number;
    radius?: number;
    /** Black one-colour logos turn white on dark; follows the theme by default. */
    dark?: boolean;
    class?: string;
  }
  let { sources = [], brand = null, icon = 'window', fallback, size = 20, box = 0, radius = 10, dark, class: className = '' }: Props = $props();

  const onDark = $derived(dark ?? getKronosTheme() !== 'light');
  let blackMark = $state(false);
  let tried = $state(0);
  const src = $derived.by(() => {
    void tried;
    return sources.find((u) => u && !failed.has(u));
  });

  function fail(): void {
    if (src) failed.add(src);
    blackMark = false;
    tried++;
  }

  /** Pictures whose pixels may be read: same site or a CDN with CORS. */
  const readable = (u: string) => u.startsWith('/') || u.startsWith('https://cdn.jsdelivr.net/');

  /** Nearly every visible pixel is dark and without colour. */
  function isBlackMark(img: HTMLImageElement): boolean {
    try {
      const n = 24;
      const c = document.createElement('canvas');
      c.width = n;
      c.height = n;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) return false;
      ctx.drawImage(img, 0, 0, n, n);
      const px = ctx.getImageData(0, 0, n, n).data;
      let seen = 0;
      let black = 0;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3]! < 128) continue;
        seen++;
        const max = Math.max(px[i]!, px[i + 1]!, px[i + 2]!);
        if (max < 70 && max - Math.min(px[i]!, px[i + 1]!, px[i + 2]!) < 24) black++;
      }
      return seen > 20 && black / seen > 0.85;
    } catch {
      return false;
    }
  }

  function check(e: Event): void {
    const img = e.currentTarget as HTMLImageElement;
    // A 16 px favicon reads worse than the drawn mark.
    if (src?.endsWith('/favicon.ico') && img.naturalWidth > 0 && img.naturalWidth < 24) {
      fail();
      return;
    }
    blackMark = Boolean(src && readable(src)) && isBlackMark(img);
  }
</script>

<span
  class={['u-logo', box > 0 ? 'is-boxed' : '', className].filter(Boolean).join(' ')}
  style:width={box ? `${box}px` : undefined}
  style:height={box ? `${box}px` : undefined}
  style:border-radius={box ? `${radius}px` : undefined}
>
  {#if src}
    <img
      class:is-inverted={onDark && blackMark}
      {src}
      alt=""
      width={size}
      height={size}
      crossorigin={readable(src) ? 'anonymous' : undefined}
      referrerpolicy="no-referrer"
      onerror={fail}
      onload={check}
    />
  {:else if fallback}
    {@render fallback()}
  {:else if brand}
    <BrandMark icon={brand} {size} />
  {:else}
    <Icon name={icon} size={Math.round(size * 0.85)} />
  {/if}
</span>
