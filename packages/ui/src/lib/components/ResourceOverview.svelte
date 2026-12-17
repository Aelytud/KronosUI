<script lang="ts" module>
  import type { Tone } from '../platform/types.js';

  export interface ResourceItem {
    label: string;
    value: number | null;
    total: number;
    caption: string;
    detail?: string;
    tone?: Tone;
  }
</script>

<script lang="ts">
  import Donut from './Donut.svelte';

  let { items, label = 'Resources' }: { items: ResourceItem[]; label?: string } = $props();
</script>

<section aria-label={label}>
  {#each items as item (item.label)}
    {@const known = item.total > 0 && item.value !== null}
    {@const percent = known ? Math.round((item.value ?? 0) / item.total * 100) + '%' : 'N/A'}
    <div class="resource">
      <Donut size={78} stroke={6} value={item.value ?? 0} max={item.total}
        center={percent} label={item.label + ' ' + percent} tone={item.tone} />
      <div>
        <h3>{item.label}</h3>
        <p>{item.caption}</p>
        {#if item.detail}<small>{item.detail}</small>{/if}
      </div>
    </div>
  {/each}
</section>

<style>
  section { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 238px), 1fr)); gap: var(--space-5); padding-block: var(--space-4); border-block: 1px solid var(--line); }
  .resource { display: flex; align-items: center; gap: var(--space-4); color: var(--ink); font-variant-numeric: tabular-nums; }
  .resource :global(.u-donut) { flex: none; }
  .resource :global(.u-donut-value) { font-size: 16px; }
  h3, p, small { margin: 0; font-size: 13px; line-height: 20px; }
  h3 { font-weight: 600; font-size: 14px; }
  small { color: var(--ink-muted); }
</style>
