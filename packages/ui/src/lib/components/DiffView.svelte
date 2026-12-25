<script lang="ts" module>
  export type DiffOp = { kind: 'same' | 'add' | 'del'; text: string; a?: number; b?: number };

  /** Line diff (LCS). Fine for config files up to a few thousand lines. */
  export function diffLines(before: string, after: string): DiffOp[] {
    const a = before.split('\n');
    const b = after.split('\n');
    const n = a.length;
    const m = b.length;
    const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      const row = dp[i]!;
      const below = dp[i + 1]!;
      for (let j = m - 1; j >= 0; j--) row[j] = a[i] === b[j] ? below[j + 1]! + 1 : Math.max(below[j]!, row[j + 1]!);
    }
    const out: DiffOp[] = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        out.push({ kind: 'same', text: a[i]!, a: i + 1, b: j + 1 });
        i++;
        j++;
      } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
        out.push({ kind: 'del', text: a[i]!, a: i + 1 });
        i++;
      } else {
        out.push({ kind: 'add', text: b[j]!, b: j + 1 });
        j++;
      }
    }
    while (i < n) out.push({ kind: 'del', text: a[i]!, a: ++i });
    while (j < m) out.push({ kind: 'add', text: b[j]!, b: ++j });
    return out;
  }
</script>

<script lang="ts">
  /**
   * Shows what changes before saving or applying: config edits, CRD updates, automation YAML.
   * Unchanged runs longer than `context * 2` lines fold into a "n unchanged lines" row.
   */
  interface Props {
    before: string;
    after: string;
    beforeLabel?: string;
    afterLabel?: string;
    context?: number;
    class?: string;
  }

  let { before, after, beforeLabel = 'Current', afterLabel = 'New', context = 3, class: className = '' }: Props = $props();

  const ops = $derived(diffLines(before, after));
  const added = $derived(ops.filter((o) => o.kind === 'add').length);
  const removed = $derived(ops.filter((o) => o.kind === 'del').length);
  let expanded = $state<Record<number, boolean>>({});

  type Row = { op: DiffOp } | { fold: number; count: number };
  const rows = $derived.by<Row[]>(() => {
    const out: Row[] = [];
    let i = 0;
    while (i < ops.length) {
      if (ops[i]!.kind !== 'same') {
        out.push({ op: ops[i]! });
        i++;
        continue;
      }
      let j = i;
      while (j < ops.length && ops[j]!.kind === 'same') j++;
      const run = j - i;
      const head = i === 0 ? 0 : context;
      const tail = j === ops.length ? 0 : context;
      if (run > head + tail + 1 && !expanded[i]) {
        for (let k = i; k < i + head; k++) out.push({ op: ops[k]! });
        out.push({ fold: i, count: run - head - tail });
        for (let k = j - tail; k < j; k++) out.push({ op: ops[k]! });
      } else for (let k = i; k < j; k++) out.push({ op: ops[k]! });
      i = j;
    }
    return out;
  });
</script>

<div class={['u-diff', className].filter(Boolean).join(' ')}>
  <div class="u-diff-head">
    <span class="u-muted">{beforeLabel} to {afterLabel}</span>
    {#if added || removed}<span class="u-num"><span class="u-diff-add">+{added}</span> <span class="u-diff-del">−{removed}</span></span>{/if}
  </div>
  {#if added === 0 && removed === 0}
    <p class="u-diff-none">No changes.</p>
  {:else}
    <div class="u-diff-body" role="table" aria-label="Changes">
      {#each rows as row, idx (idx)}
        {#if 'fold' in row}
          <button type="button" class="u-diff-fold" onclick={() => (expanded[row.fold] = true)}>
            {row.count} unchanged lines
          </button>
        {:else}
          <div class={`u-diff-row is-${row.op.kind}`} role="row">
            <span class="u-diff-ln" role="cell">{row.op.a ?? ''}</span>
            <span class="u-diff-ln" role="cell">{row.op.b ?? ''}</span>
            <span class="u-diff-sign" role="cell" aria-label={row.op.kind === 'add' ? 'added' : row.op.kind === 'del' ? 'removed' : undefined}>{row.op.kind === 'add' ? '+' : row.op.kind === 'del' ? '−' : ' '}</span>
            <span class="u-diff-text" role="cell"><code>{row.op.text || ' '}</code></span>
          </div>
        {/if}
      {/each}
    </div>
  {/if}
</div>
