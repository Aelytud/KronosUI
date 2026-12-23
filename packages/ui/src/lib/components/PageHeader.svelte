<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { BreadcrumbItem, MetaItem, TabItem } from '../platform/types.js';
  import Breadcrumbs from './Breadcrumbs.svelte';
  import Meta from './Meta.svelte';
  import Tabs from './Tabs.svelte';

  interface Props {
    title: string;
    breadcrumbs?: BreadcrumbItem[];
    meta?: MetaItem[];
    /** Data for the meta line is still loading. */
    loading?: boolean;
    description?: string;
    tabs?: TabItem[];
    activeTab?: string;
    ontabchange?: (value: string) => void;
    status?: Snippet;
    actions?: Snippet;
  }

  let {
    title,
    breadcrumbs,
    meta,
    loading = false,
    description,
    tabs,
    activeTab = $bindable(),
    ontabchange,
    status,
    actions
  }: Props = $props();

  // Titles stay lean: the description is kept as the title's tooltip, not a second line.
  // Crumbs that link nowhere only repeat the sidebar and push the title down: left out.
  const crumbs = $derived(
    breadcrumbs?.some((c, i) => c.href && (i < breadcrumbs.length - 1 || breadcrumbs.length === 1)) ? breadcrumbs : []
  );
</script>

<header class={['u-page-head', tabs && tabs.length > 0 ? 'has-tabs' : ''].filter(Boolean).join(' ')}>
  {#if crumbs.length > 0}
    <Breadcrumbs items={crumbs} />
  {/if}
  <div class="u-page-head-row">
    <div class="u-page-head-text">
      <div class="u-page-title-row">
        <h1 class="u-page-title" title={description}>{title}</h1>
        {#if status}{@render status()}{/if}
      </div>
      {#if meta && meta.length > 0}
        <Meta items={meta} {loading} />
      {/if}
    </div>
    {#if actions}
      <div class="u-page-actions">
        {@render actions()}
      </div>
    {/if}
  </div>
  {#if tabs && tabs.length > 0}
    <Tabs items={tabs} bind:value={activeTab} onchange={ontabchange} />
  {/if}
</header>
