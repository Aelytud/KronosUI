<script lang="ts">
  import type { TimelineItem } from '../platform/types.js';

  interface Props {
    items: TimelineItem[];
    dense?: boolean;
  }

  let { items, dense = false }: Props = $props();
</script>

<ul class={['u-timeline', dense ? 'is-dense' : ''].filter(Boolean).join(' ')}>
  {#each items as item}
    <li
      class={[
        'u-tl-item',
        item.tone ? `is-${item.tone}` : '',
        item.live ? 'is-live' : ''
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span class="u-tl-time">{item.time}</span>
      <span class="u-tl-rail" aria-hidden="true">
        <span class="u-tl-mark">
          <svg viewBox="0 0 16 16">
            {#if item.live}
              <circle cx="8" cy="8" r="5" stroke-dasharray="18 12" />
            {:else if item.tone === 'success'}
              <circle cx="8" cy="8" r="5" />
              <path d="M5.8 8.2l1.5 1.5 3-3" />
            {:else if item.tone === 'warning'}
              <path d="M8 3L13 12.5H3z" />
            {:else if item.tone === 'danger'}
              <circle cx="8" cy="8" r="5" />
              <path d="M6 6l4 4M10 6l-4 4" />
            {:else}
              <circle cx="8" cy="8" r="4" />
            {/if}
          </svg>
        </span>
      </span>
      <div class="u-tl-body">
        <div class="u-tl-title">
          <span>{item.title}</span>
        </div>
        {#if item.detail || item.actor || item.meta}
          <div class="u-tl-detail">
            {[item.detail, item.actor, item.meta].filter(Boolean).join(' · ')}
          </div>
        {/if}
      </div>
    </li>
  {/each}
</ul>
