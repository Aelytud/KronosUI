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
    actions
  }: Props = $props();
</script>

<header class={['u-page-head', tabs && tabs.length > 0 ? 'has-tabs' : ''].filter(Boolean).join(' ')}>
  {#if breadcrumbs && breadcrumbs.length > 0}
    <Breadcrumbs items={breadcrumbs} />
  {/if}
  <div class="u-page-head-row">
    <div class="u-page-head-text">
      <h1 class="u-page-title">{title}</h1>
      {#if description}
        <p class="u-page-desc">{description}</p>
      {/if}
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
