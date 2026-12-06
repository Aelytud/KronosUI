<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Tone } from '../platform/types.js';

  /**
   * Cloudflare (Kumo) Badge: a 20 px pill, 12/16 medium.
   * - `neutral`: filled grey ("Last 24 hours")
   * - `outline`: ringed on the surface ("● Enabled", "Build", "main")
   * - `dashed`: dashed ring, 11 px, for nav markers ("Beta", "New")
   * - `info` · `success` · `warning` · `danger`: tinted fill, toned text
   * `dot` is kept for compatibility and draws nothing: badges carry no dots.
   */
  interface Props {
    tone?: 'neutral' | 'outline' | 'dashed' | Tone;
    dot?: boolean | Tone | 'neutral';
    title?: string;
    class?: string;
    children?: Snippet;
  }

  let { tone = 'neutral', dot = false, title, class: className = '', children }: Props = $props();

</script>

<span class={['u-badge', `is-${tone}`, className].filter(Boolean).join(' ')} {title}>
  {#if children}{@render children()}{/if}
</span>
