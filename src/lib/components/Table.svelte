<script lang="ts" generics="R extends Record<string, unknown>">
  import type { Snippet } from 'svelte';
  import type { TableColumn } from '../platform/types.js';

  interface Props {
    columns: TableColumn<R>[];
    rows: R[];
    rowKey?: (row: R, index: number) => string | number;
    dense?: boolean;
    selected?: string | number | null;
    defaultSort?: { key: string; dir: 'asc' | 'desc' };
    onrowclick?: (row: R) => void;
    rowActions?: Snippet<[R]>;
    empty?: Snippet;
    class?: string;
  }

  let {
    columns,
    rows,
    rowKey = (row: R, idx: number) => (row.id as string | number | undefined) ?? idx,
    dense = false,
    selected = null,
    defaultSort,
    onrowclick,
    rowActions,
    empty,
    class: className = ''
  }: Props = $props();

  let sortOverride = $state<{ key: string; dir: 'asc' | 'desc' } | null>(null);
  const sortState = $derived(sortOverride ?? defaultSort ?? null);

  function toggleSort(col: TableColumn<R>): void {
    if (!col.sortable) return;
    if (sortState?.key === col.key) {
      sortOverride = { key: col.key, dir: sortState.dir === 'asc' ? 'desc' : 'asc' };
    } else {
      sortOverride = { key: col.key, dir: 'asc' };
    }
  }

  const sortedRows = $derived.by(() => {
    if (!sortState) return rows;
    const col = columns.find((c) => c.key === sortState?.key);
    if (!col) return rows;

    const dir = sortState.dir === 'asc' ? 1 : -1;
    return rows.slice().sort((a, b) => {
      const va = col.sortValue ? col.sortValue(a) : (a[col.key] as string | number | undefined) ?? '';
      const vb = col.sortValue ? col.sortValue(b) : (b[col.key] as string | number | undefined) ?? '';
      if (typeof va === 'number' && typeof vb === 'number') {
        return (va - vb) * dir;
      }
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * dir;
    });
  });

  function formatCell(col: TableColumn<R>, row: R): string {
    if (col.text) return String(col.text(row));
    const raw = row[col.key];
    return raw === undefined || raw === null ? '–' : String(raw);
  }
</script>

<div class={['u-table-wrap', className].filter(Boolean).join(' ')}>
  <table class={['u-table', dense ? 'is-dense' : ''].filter(Boolean).join(' ')}>
    <thead>
      <tr>
        {#each columns as col}
          {@const isSorted = sortState?.key === col.key}
          <th
            style:width={typeof col.width === 'number' ? `${col.width}px` : col.width}
            class={[
              col.num ? 'is-num' : '',
              col.sortable ? 'is-sortable' : '',
              isSorted ? 'is-sorted' : ''
            ]
              .filter(Boolean)
              .join(' ')}
            onclick={() => toggleSort(col)}
          >
            {#if col.sortable}
              <span class="u-th-sort">
                <span>{col.label}</span>
                <svg
                  class={[
                    'u-sort-mark',
                    isSorted && sortState?.dir === 'asc' ? 'is-asc' : '',
                    isSorted && sortState?.dir === 'desc' ? 'is-desc' : ''
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  viewBox="0 0 7 10"
                  aria-hidden="true"
                >
                  <path class="u-sort-up" d="M1 4L3.5 1.5L6 4" />
                  <path class="u-sort-down" d="M1 6L3.5 8.5L6 6" />
                </svg>
              </span>
            {:else}
              {col.label}
            {/if}
          </th>
        {/each}
        {#if rowActions}
          <th class="u-td-actions" aria-label="Actions"></th>
        {/if}
      </tr>
    </thead>
    <tbody>
      {#if sortedRows.length === 0}
        <tr>
          <td colspan={columns.length + (rowActions ? 1 : 0)} class="u-table-empty">
            {#if empty}
              {@render empty()}
            {:else}
              No rows found.
            {/if}
          </td>
        </tr>
      {:else}
        {#each sortedRows as row, idx (rowKey(row, idx))}
          {@const key = rowKey(row, idx)}
          {@const isSelected = selected !== null && key === selected}
          <tr
            class={[
              onrowclick ? 'is-clickable' : '',
              isSelected ? 'is-selected' : ''
            ]
              .filter(Boolean)
              .join(' ')}
            tabindex={onrowclick ? 0 : undefined}
            onclick={() => onrowclick?.(row)}
            onkeydown={(e) => {
              if (onrowclick && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onrowclick(row);
              }
            }}
          >
            {#each columns as col}
              <td
                class={[
                  col.mono ? 'is-mono' : '',
                  col.num ? 'is-num' : '',
                  col.muted ? 'is-muted' : ''
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {#if col.render}
                  {@render col.render(row)}
                {:else}
                  {formatCell(col, row)}
                {/if}
              </td>
            {/each}
            {#if rowActions}
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
              <td class="u-td-actions" onclick={(e) => e.stopPropagation()}>
                {@render rowActions(row)}
              </td>
            {/if}
          </tr>
        {/each}
      {/if}
    </tbody>
  </table>
</div>
