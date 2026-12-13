<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { SemanticColor } from '../platform/types.js';

  /**
   * Badge: a 20 px pill, 12/16 medium.
   * - `neutral`: filled grey
   * - `outline`: ringed on the surface
   * - `dashed`: dashed ring, 11 px, for nav markers
   * - SemanticColor (`info`, `success`, `warning`, `danger`, `emerald`, `sky`, `violet`, `amber`, `rose`, `teal`, `orange`, `indigo`)
   */
  interface Props {
    tone?: 'neutral' | 'outline' | 'dashed' | SemanticColor;
    dot?: boolean | SemanticColor | 'neutral';
    title?: string;
    class?: string;
    children?: Snippet;
  }

  let { tone = 'neutral', dot = false, title, class: className = '', children }: Props = $props();

  const dotClass = $derived(
    typeof dot === 'string' ? `is-${dot}` : tone !== 'neutral' && tone !== 'outline' && tone !== 'dashed' ? `is-${tone}` : ''
  );
</script>

<span class={['u-badge', `is-${tone}`, className].filter(Boolean).join(' ')} {title}>
  {#if dot}<span class={['u-badge-dot', dotClass].filter(Boolean).join(' ')} aria-hidden="true"></span>{/if}
  {#if children}{@render children()}{/if}
</span>
