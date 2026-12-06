<script lang="ts">
  import type { StatusLineSegment } from '../platform/types.js';

  interface Props {
    session?: string;
    left?: StatusLineSegment[];
    right?: StatusLineSegment[];
  }

  let { session, left = [], right = [] }: Props = $props();
</script>

<footer class="u-statusline" aria-label="Status">
  {#if session}
    <span class="u-sl-session">{session}</span>
  {/if}
  {#each left as seg}
    {#if seg.href}
      <a
        href={seg.href}
        class={[
          'u-sl-seg',
          seg.active ? 'is-active' : '',
          seg.tone ? `is-${seg.tone}` : ''
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {seg.text}
      </a>
    {:else}
      <span
        class={[
          'u-sl-seg',
          seg.active ? 'is-active' : '',
          seg.tone ? `is-${seg.tone}` : ''
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {seg.text}
      </span>
    {/if}
  {/each}

  <span class="u-sl-fill"></span>

  {#each right as seg}
    <span
      class={[
        'u-sl-seg',
        seg.active ? 'is-active' : '',
        seg.tone ? `is-${seg.tone}` : ''
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {#if seg.pulse}<span class="u-sl-pulse" aria-hidden="true"></span>{/if}{seg.text}
    </span>
  {/each}
</footer>
