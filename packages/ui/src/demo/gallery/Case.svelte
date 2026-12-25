<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Forced } from './force.js';
  /** One state of a component. `w` is its width in px, `full` the whole row. */
  let { label, w, full = false, row = false, force, children }: { label: string; w?: number; full?: boolean; row?: boolean; force?: Forced; children: Snippet } = $props();
</script>

<div class="case" class:is-full={full} style:width={w ? `${w}px` : undefined} data-case={label}>
  <span class="case-label">{label}</span>
  <div class="case-body" class:is-row={row} data-force={force}>{@render children()}</div>
</div>

<style>
  .case { display: flex; flex-direction: column; gap: var(--space-2); max-width: 100%; min-width: 0; }
  .case.is-full { width: 100%; }
  .case-label { font-size: 12px; line-height: 16px; color: var(--ink-subtle); }
  .case-body { min-width: 0; }
  .case-body:not(.is-row) > :global(:not([popover], .u-portal) + :not([popover], .u-portal)) { margin-top: var(--space-3); }
  .case-body.is-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
</style>
