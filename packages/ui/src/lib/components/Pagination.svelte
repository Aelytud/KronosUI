<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    total: number;
    size: number;
    page?: number;
    onchange?: (page: number) => void;
  }

  let { total, size, page = $bindable(1), onchange }: Props = $props();

  const totalPages = $derived(Math.max(1, Math.ceil(total / Math.max(1, size))));
  const startItem = $derived(total === 0 ? 0 : (page - 1) * size + 1);
  const endItem = $derived(Math.min(total, page * size));

  const tokens = $derived.by(() => {
    const pages: Array<number | 'gap'> = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (page > 3) pages.push('gap');
    const lo = Math.max(2, page - 1);
    const hi = Math.min(totalPages - 1, page + 1);
    for (let i = lo; i <= hi; i += 1) pages.push(i);
    if (page < totalPages - 2) pages.push('gap');
    pages.push(totalPages);
    return pages;
  });

  function go(next: number): void {
    const clamped = Math.min(totalPages, Math.max(1, next));
    page = clamped;
    onchange?.(clamped);
  }
</script>

<nav class="u-pager" aria-label="Pagination">
  <span class="u-pager-info">
    {#if total === 0}Nothing to show{:else}<b>{startItem} to {endItem}</b> of {total}{/if}
  </span>
  <span class="u-spacer"></span>
  <span class="u-pager-group">
    <button
      type="button"
      class="u-pager-step"
      aria-label="Previous page"
      disabled={page <= 1}
      onclick={() => go(page - 1)}
    >
      <Icon name="chevron-left" />
    </button>
    {#each tokens as tok}
      {#if tok === 'gap'}
        <span class="u-pager-gap" aria-hidden="true">…</span>
      {:else}
        <button
          type="button"
          class={['u-pager-page', page === tok ? 'is-on' : ''].filter(Boolean).join(' ')}
          aria-current={page === tok ? 'page' : undefined}
          onclick={() => go(tok)}
        >
          {tok}
        </button>
      {/if}
    {/each}
    <button
      type="button"
      class="u-pager-step"
      aria-label="Next page"
      disabled={page >= totalPages}
      onclick={() => go(page + 1)}
    >
      <Icon name="chevron" />
    </button>
  </span>
</nav>
