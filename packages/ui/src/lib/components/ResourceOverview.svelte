<script lang="ts">
  import Donut from './Donut.svelte';

  interface Resource {
    label: string;
    value: number | null;
    total: number;
    caption: string;
    detail?: string;
  }
  let { items, label = 'Resources' }: { items: Resource[]; label?: string } = $props();
</script>

<section aria-label={label}>
  {#each items as item (item.label)}
    {@const known = item.total > 0 && item.value !== null}
    {@const percent = known ? Math.round((item.value ?? 0) / item.total * 100) + '%' : 'N/A'}
    <div class="resource">
      <Donut size={78} stroke={6} value={item.value ?? 0} max={item.total}
        center={percent} label={item.label + ' ' + percent} />
      <div>
        <h3>{item.label}</h3>
        <p>{item.caption}</p>
        {#if item.detail}<small>{item.detail}</small>{/if}
      </div>
    </div>
  {/each}
</section>

<style>
  section { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 238px), 1fr)); gap: 20px; padding-block: 18px; border-block: 1px solid var(--line); }
  .resource { display: flex; align-items: center; gap: 16px; color: var(--ink); font-variant-numeric: tabular-nums; }
  .resource :global(.u-donut) { flex: none; }
  .resource :global(.u-donut-value) { font-size: 16px; }
  h3, p, small { margin: 0; font-size: 13px; line-height: 20px; }
  h3 { font-weight: 600; font-size: 14px; }
  small { color: var(--ink-muted); }
</style>
