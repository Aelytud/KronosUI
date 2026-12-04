<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Tone } from '../platform/types.js';

  interface Props {
    tone?: Tone;
    mono?: boolean;
    quiet?: boolean;
    class?: string;
    children?: Snippet;
  }

  let { tone, mono = false, quiet = false, class: className = '', children }: Props = $props();
</script>

<span
  class={[
    'u-status',
    tone ? `is-${tone}` : '',
    mono ? 'u-mono' : '',
    quiet ? 'is-quiet' : '',
    className
  ]
    .filter(Boolean)
    .join(' ')}
>
  <svg class="u-status-glyph" viewBox="0 0 14 14" aria-hidden="true">
    {#if tone === 'success'}
      <circle cx="7" cy="7" r="4.5" />
      <path d="M5 7.2l1.4 1.4 2.6-2.8" />
    {:else if tone === 'warning'}
      <path d="M7 2.2L12.2 11.5H1.8z" />
      <path d="M7 5.5v2.8" />
      <path d="M7 10v.2" />
    {:else if tone === 'danger'}
      <circle cx="7" cy="7" r="4.5" />
      <path d="M5.2 5.2l3.6 3.6M8.8 5.2l-3.6 3.6" />
    {:else if tone === 'info'}
      <circle cx="7" cy="7" r="4.5" />
      <path d="M7 6.5v3" />
      <path d="M7 4.6v.2" />
    {:else}
      <circle cx="7" cy="7" r="4.5" stroke-dasharray="2.5 2.5" />
    {/if}
  </svg>
  {#if children}
    <span>{@render children()}</span>
  {/if}
</span>
