<script lang="ts">
  /*
   * A state as a coloured dot + word: "Running" in green, "Offline" in red.
   * While the state changes (busy) a small spinner leads. Optional `pill`
   * gives a tinted pill container for headers and summary cards.
   */
  import type { Snippet } from 'svelte';
  import type { SemanticColor } from '../platform/types.js';

  interface Props {
    tone?: SemanticColor;
    mono?: boolean;
    quiet?: boolean;
    pill?: boolean;
    pulse?: boolean;
    /** The state is changing (booting, updating): the glyph turns into a spinner. */
    busy?: boolean;
    class?: string;
    children?: Snippet;
  }

  let { tone, mono = false, quiet = false, pill = false, pulse = false, busy = false, class: className = '', children }: Props = $props();
</script>

<span
  class={[
    'u-status',
    tone ? `is-${tone}` : '',
    mono ? 'u-mono' : '',
    quiet ? 'is-quiet' : '',
    pill ? 'is-pill' : '',
    pulse ? 'is-pulse' : '',
    busy ? 'is-busy' : '',
    className
  ]
    .filter(Boolean)
    .join(' ')}
>
  {#if busy}
    <svg class="u-status-glyph is-busy" viewBox="0 0 14 14" aria-hidden="true">
      <circle class="u-status-track" cx="7" cy="7" r="4.5" />
      <path class="u-status-arc" d="M7 2.5a4.5 4.5 0 0 1 4.5 4.5" />
    </svg>
  {:else}
    <span class="u-status-dot" aria-hidden="true"></span>
  {/if}
  {#if children}
    <span>{@render children()}</span>
  {/if}
</span>
