<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { MenuItem } from '../platform/types.js';
  import Button from './Button.svelte';
  import Dropdown from './Dropdown.svelte';
  import Icon from './Icon.svelte';
  import LoadingBar from './LoadingBar.svelte';

  /**
   * Cloudflare "layer card": a darker header bar (title, optional pill, arrow
   * link) over an inset sheet that holds the content.
   */
  interface Props {
    title?: string;
    /** Right side of the header: muted text or controls. */
    aside?: Snippet | string;
    /** Small pill right after the title, e.g. "Last 24 hours". */
    pill?: string;
    /** Makes the whole header a link with an arrow on the right. */
    href?: string;
    menu?: MenuItem[];
    loading?: boolean;
    /** Content goes edge to edge (tables, stat cells, row lists). */
    flush?: boolean;
    class?: string;
    children?: Snippet;
  }

  let {
    title,
    aside,
    pill,
    href,
    menu,
    loading = false,
    flush = false,
    class: className = '',
    children
  }: Props = $props();

  const hasHead = $derived(Boolean(title || aside || pill || href || (menu && menu.length > 0)));
</script>

{#snippet headInner()}
  <span class="u-panel-heading">
    {#if title}
      <h3 class="u-panel-title">{title}</h3>
    {/if}
    {#if pill}
      <span class="u-panel-pill">{pill}</span>
    {/if}
  </span>
  <span class="u-panel-aside">
    {#if typeof aside === 'string'}
      <span>{aside}</span>
    {:else if aside}
      {@render aside()}
    {/if}
    {#if menu && menu.length > 0}
      <span class="u-panel-menu">
        <Dropdown items={menu} align="end" attached={false}>
          {#snippet trigger({ toggle })}
            <Button size="sm" variant="ghost" icon="more" label="Panel actions" onclick={toggle} />
          {/snippet}
        </Dropdown>
      </span>
    {/if}
    {#if href}
      <Icon name="arrow-right" class="u-panel-arrow" />
    {/if}
  </span>
{/snippet}

<section class={['u-panel', hasHead ? 'has-head' : '', flush ? 'is-flush' : '', className].filter(Boolean).join(' ')}>
  {#if hasHead}
    {#if href}
      <a class="u-panel-head is-link" {href}>{@render headInner()}</a>
    {:else}
      <div class="u-panel-head">{@render headInner()}</div>
    {/if}
  {/if}
  <div class="u-panel-body">
    {#if loading}
      <LoadingBar class="u-panel-loadbar" />
    {/if}
    {#if children}
      {@render children()}
    {/if}
  </div>
</section>
