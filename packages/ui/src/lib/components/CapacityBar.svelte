<script lang="ts">
  /** Stacked reservations and an independent usage tick, in the same units as total. */
  let { label, total, reserved, primary = reserved, used = null, compact = false }: {
    label: string;
    total: number;
    reserved: number;
    primary?: number;
    used?: number | null;
    compact?: boolean;
  } = $props();
  const pct = (n: number) => total > 0 ? Math.min(100, Math.max(0, n / total * 100)) : 0;
  const first = $derived(pct(Math.min(primary, reserved)));
</script>

<span class="capacity" class:compact role="img" aria-label={label} title={label}>
  <span class="primary" style:width={first + '%'}></span>
  <span class="rest" style:width={pct(reserved) - first + '%'}></span>
  {#if used !== null && total > 0}<span class="usage" style:left={pct(used) + '%'}></span>{/if}
</span>

<style>
  .capacity { position: relative; display: flex; height: 6px; background: var(--bg-300); border-radius: 3px; }
  .compact { height: 4px; margin-top: 5px; }
  .primary { background: var(--data-1); border-radius: 3px 0 0 3px; }
  .rest { background: var(--ink-muted); }
  .usage { position: absolute; inset-block: -3px; width: 2px; translate: -1px; border-radius: 1px; background: var(--ink); box-shadow: 0 0 0 1px var(--bg-100); }
  @media (prefers-reduced-motion: no-preference) { .primary, .rest { transition: width 300ms ease; } }
</style>
