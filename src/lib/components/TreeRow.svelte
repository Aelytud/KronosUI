<script lang="ts">
  import type { Snippet } from 'svelte';
  import Method from './Method.svelte';

  interface Props {
    depth?: number;
    lastChild?: boolean;
    method?: string;
    meta?: string;
    active?: boolean;
    muted?: boolean;
    onclick?: () => void;
    children?: Snippet;
  }

  let {
    depth = 0,
    lastChild = false,
    method,
    meta,
    active = false,
    muted = false,
    onclick,
    children
  }: Props = $props();

  const indentPx = $derived(8 + depth * 18);
</script>

<button
  type="button"
  role="treeitem"
  aria-selected={active}
  class={[
    'u-tree-row',
    active ? 'is-active' : '',
    muted ? 'is-muted' : ''
  ]
    .filter(Boolean)
    .join(' ')}
  style:padding-left="{indentPx}px"
  {onclick}
>
  {#if depth > 0}
    {#each Array.from({ length: depth }) as _, lvl}
      {@const isDirect = lvl === depth - 1}
      <span
        class={[
          'u-tree-guide',
          isDirect && lastChild ? 'is-end' : isDirect ? 'is-tee' : ''
        ]
          .filter(Boolean)
          .join(' ')}
        style:left="{12 + lvl * 18}px"
        aria-hidden="true"
      ></span>
    {/each}
  {/if}

  {#if method}
    <Method {method} />
  {/if}

  <span class="u-tree-label">
    {#if children}
      {@render children()}
    {/if}
  </span>

  {#if meta}
    <span class="u-tree-meta u-muted">{meta}</span>
  {/if}
</button>
