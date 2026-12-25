<script lang="ts" module>
  export interface FilterField {
    key: string;
    label: string;
    /** Fixed choices (status, node, type); without them the value is free text. */
    options?: { value: string; label: string }[];
  }
  export type FilterOp = 'is' | 'is-not' | 'contains';
  export interface ActiveFilter {
    field: string;
    op: FilterOp;
    value: string;
  }

  /** Applies search and filters to rows; `get` reads a field's value from a row. */
  export function applyFilters<R>(
    rows: R[],
    filters: ActiveFilter[],
    get: (row: R, field: string) => unknown,
    search = '',
    searchFields: string[] = []
  ): R[] {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (q && !searchFields.some((f) => String(get(row, f) ?? '').toLowerCase().includes(q))) return false;
      return filters.every((f) => {
        const v = String(get(row, f.field) ?? '').toLowerCase();
        const want = f.value.toLowerCase();
        if (f.op === 'is') return v === want;
        if (f.op === 'is-not') return v !== want;
        return v.includes(want);
      });
    });
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';
  import Input from './Input.svelte';
  import Popover from './Popover.svelte';
  import Select from './Select.svelte';

  /**
   * Cloudflare-style filtering above a table: a search field, the active filters as
   * removable "Field is value" chips, and "Add filter" to build one more.
   */
  interface Props {
    fields: FilterField[];
    filters?: ActiveFilter[];
    search?: string;
    searchPlaceholder?: string;
    /** Count shown at the end, e.g. "12 of 40". */
    summary?: string;
    /** Controls on the right (view switch, create button). */
    actions?: Snippet;
    onchange?: (filters: ActiveFilter[], search: string) => void;
    class?: string;
  }

  let {
    fields,
    filters = $bindable([]),
    search = $bindable(''),
    searchPlaceholder = 'Search',
    summary,
    actions,
    onchange,
    class: className = ''
  }: Props = $props();

  const OPS: { value: FilterOp; label: string }[] = [
    { value: 'is', label: 'is' },
    { value: 'is-not', label: 'is not' },
    { value: 'contains', label: 'contains' }
  ];

  let open = $state(false);
  let draftField = $state('');
  let draftOp = $state<FilterOp>('is');
  let draftValue = $state('');
  const field = $derived(fields.find((f) => f.key === draftField));

  function reset(): void {
    draftField = fields[0]?.key ?? '';
    draftOp = 'is';
    draftValue = '';
  }
  $effect(() => {
    if (open) reset();
  });

  function emit(): void {
    onchange?.(filters, search);
  }
  function add(close: () => void): void {
    if (!draftField || !draftValue.trim()) return;
    filters = [...filters, { field: draftField, op: draftOp, value: draftValue.trim() }];
    emit();
    close();
  }
  function remove(i: number): void {
    filters = filters.filter((_, j) => j !== i);
    emit();
  }
  function labelOf(f: ActiveFilter): { field: string; value: string } {
    const def = fields.find((x) => x.key === f.field);
    return { field: def?.label ?? f.field, value: def?.options?.find((o) => o.value === f.value)?.label ?? f.value };
  }
</script>

<div class={['u-filterbar', className].filter(Boolean).join(' ')}>
  <div class="u-filterbar-main">
    <Input
      class="u-filterbar-search"
      icon="search"
      hotkey="/"
      placeholder={searchPlaceholder}
      aria-label={searchPlaceholder}
      bind:value={search}
      oninput={emit}
    />
    {#each filters as f, i (i)}
      {@const l = labelOf(f)}
      <span class="u-filter-chip">
        <span class="u-muted">{l.field}</span>
        <span>{OPS.find((o) => o.value === f.op)?.label}</span>
        <strong>{l.value}</strong>
        <button type="button" class="u-filter-x" aria-label={`Remove filter ${l.field} ${f.op} ${l.value}`} onclick={() => remove(i)}><Icon name="x" size={12} /></button>
      </span>
    {/each}
    <Popover bind:open label="Add filter" width="300px">
      {#snippet trigger({ toggle, open: isOpen, id })}
        <Button size="sm" variant="ghost" icon="filter" onclick={toggle} aria-expanded={isOpen} aria-controls={id}>Add filter</Button>
      {/snippet}
      {#snippet children({ close })}
        <form
          class="u-filter-form"
          onsubmit={(e) => {
            e.preventDefault();
            add(close);
          }}
        >
          <Select label="Field" options={fields.map((f) => ({ value: f.key, label: f.label }))} bind:value={draftField} onchange={() => (draftValue = '')} />
          <Select label="Operator" options={OPS} value={draftOp} onchange={(v) => (draftOp = v as FilterOp)} />
          {#if field?.options}
            <Select label="Value" options={field.options} bind:value={draftValue} placeholder="Choose…" />
          {:else}
            <Input label="Value" bind:value={draftValue} />
          {/if}
          <div class="u-filter-form-foot">
            <Button size="sm" variant="ghost" onclick={close}>Cancel</Button>
            <Button size="sm" variant="primary" type="submit" disabled={!draftValue.trim()}>Apply</Button>
          </div>
        </form>
      {/snippet}
    </Popover>
    {#if filters.length > 0}
      <button
        type="button"
        class="u-link-btn"
        onclick={() => {
          filters = [];
          emit();
        }}>Clear all</button
      >
    {/if}
  </div>
  <div class="u-filterbar-side">
    {#if summary}<span class="u-muted u-num">{summary}</span>{/if}
    {#if actions}{@render actions()}{/if}
  </div>
</div>
