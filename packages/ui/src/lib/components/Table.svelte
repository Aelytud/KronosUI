<script lang="ts" generics="R extends object">
  import { onMount, type Snippet } from 'svelte';
  import { flip } from 'svelte/animate';
  import { flash, MOVE, reducedMotion } from '../platform/motion.js';
  import type { TableColumn } from '../platform/types.js';
  import Icon from './Icon.svelte';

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
    /** Show placeholder rows shaped like the columns until data arrives. */
    loading?: boolean;
    /** How many placeholder rows; defaults to 8. */
    skeletonRows?: number;
    /** A quiet line under the rows: counts, what is hidden, what the filter does. */
    footer?: Snippet;
    /** Checkbox column for picking several rows; Shift-click selects a range. */
    selectable?: boolean;
    /** Keys of the checked rows. */
    selection?: (string | number)[];
    /** Bar shown above the table while rows are checked: the bulk actions. */
    bulkActions?: Snippet<[(string | number)[]]>;
    class?: string;
  }

  let {
    columns,
    rows,
    rowKey = (row: R, idx: number) => ((row as Record<string, unknown>).id as string | number | undefined) ?? idx,
    dense = false,
    selected = null,
    defaultSort,
    onrowclick,
    rowActions,
    empty,
    loading = false,
    skeletonRows = 8,
    footer,
    selectable = false,
    selection = $bindable([]),
    bulkActions,
    class: className = ''
  }: Props = $props();

  // Rows cascade in on the first render only; later rows appear without delay.
  let settled = $state(false);
  onMount(() => {
    const t = window.setTimeout(() => (settled = true), 400);
    return () => window.clearTimeout(t);
  });
  const moveOpts = { ...MOVE, duration: reducedMotion() ? 0 : MOVE.duration };

  let sortOverride = $state<{ key: string; dir: 'asc' | 'desc' } | null>(null);
  const sortState = $derived(sortOverride ?? defaultSort ?? null);

  function toggleSort(col: TableColumn<R>): void {
    if (!col.sortable) return;
    if (sortState?.key === col.key) {
      sortOverride = { key: col.key, dir: sortState.dir === 'asc' ? 'desc' : 'asc' };
    } else {
      sortOverride = { key: col.key, dir: 'asc' };
    }
    if (holding) {
      heldOrder = [];
      queueMicrotask(() => {
        if (holding) heldOrder = naturalRows.map((row, i) => rowKey(row, i));
      });
    }
  }

  // While the pointer or focus is in the table, live re-sorting is held back so a row
  // never moves away under the cursor. Clicking a header sorts at once.
  let holding = $state(false);
  let heldOrder: (string | number)[] = [];

  const naturalRows = $derived.by(() => {
    if (!sortState) return rows;
    const col = columns.find((c) => c.key === sortState?.key);
    if (!col) return rows;

    const dir = sortState.dir === 'asc' ? 1 : -1;
    return rows.slice().sort((a, b) => {
      const va = col.sortValue ? col.sortValue(a) : ((a as Record<string, unknown>)[col.key] as string | number | undefined) ?? '';
      const vb = col.sortValue ? col.sortValue(b) : ((b as Record<string, unknown>)[col.key] as string | number | undefined) ?? '';
      if (typeof va === 'number' && typeof vb === 'number') {
        return (va - vb) * dir;
      }
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * dir;
    });
  });

  const sortedRows = $derived.by(() => {
    const natural = naturalRows;
    if (!holding || heldOrder.length === 0) return natural;
    const rank = new Map(heldOrder.map((k, i) => [k, i]));
    return natural
      .map((row, i) => ({ row, r: rank.get(rowKey(row, i)) ?? Number.MAX_SAFE_INTEGER, i }))
      .sort((a, b) => a.r - b.r || a.i - b.i)
      .map((x) => x.row);
  });

  let lastPicked: number | null = null;
  const selSet = $derived(new Set(selection));

  function pickRow(idx: number, key: string | number, shift: boolean): void {
    const next = new Set(selection);
    const on = !next.has(key);
    if (shift && lastPicked !== null) {
      const [a, b] = lastPicked < idx ? [lastPicked, idx] : [idx, lastPicked];
      for (let i = a; i <= b; i++) {
        const r = sortedRows[i];
        if (r === undefined) continue;
        const k = rowKey(r, i);
        if (on) next.add(k);
        else next.delete(k);
      }
    } else if (on) next.add(key);
    else next.delete(key);
    lastPicked = idx;
    selection = [...next];
  }

  const allKeys = $derived(sortedRows.map((r, i) => rowKey(r, i)));
  const allOn = $derived(allKeys.length > 0 && allKeys.every((k) => selSet.has(k)));
  const someOn = $derived(!allOn && allKeys.some((k) => selSet.has(k)));
  function toggleAll(): void {
    selection = allOn ? [] : allKeys;
  }

  function hold(on: boolean): void {
    if (on === holding) return;
    heldOrder = on ? sortedRows.map((row, i) => rowKey(row, i)) : [];
    holding = on;
  }

  function liveValue(col: TableColumn<R>, row: R): unknown {
    return col.text ? col.text(row) : (row as Record<string, unknown>)[col.key];
  }

  function formatCell(col: TableColumn<R>, row: R): string {
    if (col.text) return String(col.text(row));
    const raw = (row as Record<string, unknown>)[col.key];
    return raw === undefined || raw === null ? '–' : String(raw);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class={['u-table-wrap', className].filter(Boolean).join(' ')}
  onpointerenter={() => hold(true)}
  onpointerleave={() => hold(false)}
  onfocusin={() => hold(true)}
  onfocusout={(e) => {
    if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) hold(false);
  }}
>
  {#if selectable && bulkActions && selection.length > 0}
    <div class="u-bulk" role="region" aria-label="Selection">
      <span class="u-bulk-count u-num">{selection.length} selected</span>
      <div class="u-bulk-actions">{@render bulkActions(selection)}</div>
      <button type="button" class="u-link-btn" onclick={() => (selection = [])}>Clear</button>
    </div>
  {/if}
  <table class={['u-table', dense ? 'is-dense' : '', onrowclick ? 'is-interactive' : ''].filter(Boolean).join(' ')}>
    <thead>
      <tr>
        {#if selectable}
          <th class="u-td-select">
            <input
              type="checkbox"
              class="u-row-check"
              aria-label="Select all rows"
              checked={allOn}
              indeterminate={someOn}
              onchange={toggleAll}
            />
          </th>
        {/if}
        {#each columns as col}
          {@const isSorted = sortState?.key === col.key}
          <th
            scope="col"
            style:width={typeof col.width === 'number' ? `${col.width}px` : col.width}
            aria-sort={col.sortable ? (isSorted ? (sortState?.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
            class={[
              col.num ? 'is-num' : '',
              col.truncate ? 'is-truncate' : '',
              col.optional ? 'is-optional' : '',
              col.sortable ? 'is-sortable' : '',
              isSorted ? 'is-sorted' : ''
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {#if col.sortable}
              <button type="button" class="u-th-sort" onclick={() => toggleSort(col)}>
                <span class="u-th-label">{col.label}</span>
                <Icon
                  name="arrow-up"
                  weight="bold"
                  size={12}
                  class={['u-sort-mark', isSorted ? 'is-on' : '', isSorted && sortState?.dir === 'desc' ? 'is-desc' : '']
                    .filter(Boolean)
                    .join(' ')}
                />
              </button>
            {:else}
              <span class="u-th-label">{col.label}</span>
            {/if}
          </th>
        {/each}
        {#if rowActions}
          <th class="u-td-actions" aria-label="Actions"></th>
        {/if}
      </tr>
    </thead>
    <tbody>
      {#if loading}
        {#each Array(skeletonRows) as _, r}
          <tr class="is-skel" aria-hidden="true">
            {#if selectable}<td class="u-td-select"></td>{/if}
            {#each columns as col, c}
              {@const w = col.num ? 36 + ((r * 7 + c * 13) % 5) * 8 : 42 + ((r * 17 + c * 29) % 9) * 6}
              <td class={[col.num ? 'is-num' : '', col.optional ? 'is-optional' : ''].filter(Boolean).join(' ')}>
                <span class="u-skel is-text" style:width="{Math.min(w, 92)}%" style:max-width="{col.num ? 72 : 220}px" style:--d="{Math.min(r, 10) * 35}ms"></span>
                {#if c === 0 && col.render}
                  <span class="u-skel is-text u-skel-sub" style:width="{30 + ((r * 11) % 4) * 8}%" style:max-width="120px" style:--d="{Math.min(r, 10) * 35}ms"></span>
                {/if}
              </td>
            {/each}
            {#if rowActions}<td class="u-td-actions"></td>{/if}
          </tr>
        {/each}
      {:else if sortedRows.length === 0}
        <tr class="is-empty">
          <td colspan={columns.length + (rowActions ? 1 : 0) + (selectable ? 1 : 0)} class="u-table-empty">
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
            animate:flip={moveOpts}
            style:--row-delay={settled ? null : `${Math.min(idx, 14) * 16}ms`}
            class={[onrowclick ? 'is-clickable' : '', isSelected ? 'is-selected' : '', selSet.has(key) ? 'is-checked' : ''].filter(Boolean).join(' ')}
            aria-selected={onrowclick ? isSelected : undefined}
            tabindex={onrowclick ? 0 : undefined}
            onclick={() => onrowclick?.(row)}
            onkeydown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (onrowclick && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onrowclick(row);
              }
            }}
          >
            {#if selectable}
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
              <td class="u-td-select" onclick={(e) => e.stopPropagation()}>
                <input
                  type="checkbox"
                  class="u-row-check"
                  aria-label="Select row"
                  checked={selSet.has(key)}
                  onclick={(e) => pickRow(idx, key, e.shiftKey)}
                />
              </td>
            {/if}
            {#each columns as col}
              <td
                use:flash={col.live ? liveValue(col, row) : undefined}
                class={[
                  col.mono ? 'is-mono' : '',
                  col.num ? 'is-num' : '',
                  col.muted ? 'is-muted' : '',
                  col.truncate ? 'is-truncate' : '',
                  col.optional ? 'is-optional' : ''
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {#if col.render}
                  {@render col.render(row)}
                {:else if col.truncate}
                  <span class="u-cell-truncate" title={formatCell(col, row)}>{formatCell(col, row)}</span>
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
  {#if footer && !loading}
    <div class="u-table-foot">{@render footer()}</div>
  {/if}
</div>
