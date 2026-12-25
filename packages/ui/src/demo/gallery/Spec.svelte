<script lang="ts">
  import type { Snippet } from 'svelte';
  /** One component of the gallery: its name and its cases. */
  let { name, note, children }: { name: string; note?: string; children: Snippet } = $props();
</script>

<section class="spec" id={name} data-spec={name}>
  <h2>{name}</h2>
  {#if note}<p>{note}</p>{/if}
  <div class="spec-cases">{@render children()}</div>
</section>

<style>
  .spec { padding: var(--space-6) 0; border-top: 1px solid var(--line); scroll-margin-top: 60px; }
  h2 { margin: 0 0 var(--space-4); font-size: 16px; line-height: 24px; font-weight: 600; }
  p { margin: calc(-1 * var(--space-2)) 0 var(--space-4); font-size: 13px; color: var(--ink-muted); }
  .spec-cases { display: flex; flex-wrap: wrap; align-items: flex-start; gap: var(--space-6); }
</style>
