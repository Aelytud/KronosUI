<script lang="ts">
  import type { TimelineItem } from '../platform/types.js';
  import Icon from './Icon.svelte';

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
          <Icon
            name={item.live
              ? 'spinner'
              : item.tone === 'success'
                ? 'check-circle'
                : item.tone === 'warning'
                  ? 'alert-triangle'
                  : item.tone === 'danger'
                    ? 'x-circle'
                    : item.tone === 'info'
                      ? 'info'
                      : 'clock'}
          />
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
