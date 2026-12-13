<script lang="ts" module>
  export interface KeyValueRow {
    key: string;
    value: string;
    /** Masked until revealed (passwords, tokens). */
    secret?: boolean;
    /** Locked key (a variable the template defines); the value stays editable. */
    fixedKey?: boolean;
    description?: string;
  }
</script>

<script lang="ts">
  /**
   * Edits environment variables, labels and headers as rows of key and value, like the
   * Cloudflare and Pterodactyl variable editors. Paste `KEY=value` lines to add many at once.
   */
  interface Props {
    rows?: KeyValueRow[];
    keyLabel?: string;
    valueLabel?: string;
    disabled?: boolean;
    /** Allow adding and removing rows (off: only edit values of fixed rows). */
    editableKeys?: boolean;
    keyPattern?: RegExp;
    onchange?: (rows: KeyValueRow[]) => void;
    class?: string;
  }

  let {
    rows = $bindable([]),
    keyLabel = 'Key',
    valueLabel = 'Value',
    disabled = false,
    editableKeys = true,
    keyPattern = /^[A-Za-z_][A-Za-z0-9_.-]*$/,
    onchange,
    class: className = ''
  }: Props = $props();

  let revealed = $state<Record<number, boolean>>({});

  const dupes = $derived.by(() => {
    const seen = new Map<string, number>();
    for (const r of rows) if (r.key) seen.set(r.key, (seen.get(r.key) ?? 0) + 1);
    return new Set([...seen].filter(([, n]) => n > 1).map(([k]) => k));
  });

  function set(next: KeyValueRow[]): void {
    rows = next;
    onchange?.(next);
  }
  function update(i: number, patch: Partial<KeyValueRow>): void {
    set(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }
  function addRow(): void {
    set([...rows, { key: '', value: '' }]);
  }
  function remove(i: number): void {
    set(rows.filter((_, j) => j !== i));
  }

  function onPaste(e: ClipboardEvent, i: number): void {
    const text = e.clipboardData?.getData('text') ?? '';
    const lines = text.split(/\r?\n/).filter((l) => /^\s*[^#=\s][^=]*=/.test(l));
    if (lines.length < 1 || (lines.length === 1 && !text.includes('='))) return;
    e.preventDefault();
    const parsed = lines.map((l) => {
      const at = l.indexOf('=');
      return { key: l.slice(0, at).trim().replace(/^export\s+/, ''), value: l.slice(at + 1).trim().replace(/^(['"])(.*)\1$/, '$2') };
    });
    const next = [...rows];
    next.splice(i, rows[i]?.key || rows[i]?.value ? 0 : 1, ...parsed);
    set(next);
  }
</script>

<div class={['u-kve', className].filter(Boolean).join(' ')}>
  <div class="u-kve-row u-kve-head" aria-hidden="true">
    <span>{keyLabel}</span><span>{valueLabel}</span><span></span>
  </div>
  {#each rows as row, i (i)}
    {@const keyBad = row.key !== '' && (!keyPattern.test(row.key) || dupes.has(row.key))}
    <div class="u-kve-row">
      <div class="u-kve-key">
        <input
          class={['u-input u-mono', keyBad ? 'is-error' : ''].filter(Boolean).join(' ')}
          aria-label={`${keyLabel} ${i + 1}`}
          aria-invalid={keyBad || undefined}
          value={row.key}
          placeholder="NAME"
          readonly={row.fixedKey || !editableKeys}
          {disabled}
          oninput={(e) => update(i, { key: (e.currentTarget as HTMLInputElement).value })}
          onpaste={(e) => onPaste(e, i)}
        />
        {#if row.description}<span class="u-field-hint">{row.description}</span>{/if}
        {#if keyBad}<span class="u-field-hint is-error">{dupes.has(row.key) ? 'Duplicate key' : 'Letters, digits, _ . - only'}</span>{/if}
      </div>
      <div class="u-kve-value">
        <input
          class="u-input u-mono"
          aria-label={`${valueLabel} for ${row.key || `row ${i + 1}`}`}
          type={row.secret && !revealed[i] ? 'password' : 'text'}
          value={row.value}
          {disabled}
          autocomplete="off"
          oninput={(e) => update(i, { value: (e.currentTarget as HTMLInputElement).value })}
        />
        {#if row.secret}
          <button type="button" class="u-link-btn" onclick={() => (revealed[i] = !revealed[i])}>
            {revealed[i] ? 'Hide' : 'Show'}
          </button>
        {/if}
      </div>
      <div class="u-kve-actions">
        {#if editableKeys && !row.fixedKey && !disabled}
          <button type="button" class="u-btn u-btn-ghost u-btn-sm" aria-label={`Remove ${row.key || `row ${i + 1}`}`} onclick={() => remove(i)}>Remove</button>
        {/if}
      </div>
    </div>
  {/each}
  {#if editableKeys && !disabled}
    <div class="u-kve-foot">
      <button type="button" class="u-btn u-btn-secondary u-btn-sm" onclick={addRow}>Add variable</button>
      <span class="u-field-hint">Paste KEY=value lines to add several.</span>
    </div>
  {/if}
</div>
