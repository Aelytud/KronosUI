<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { MenuItem } from '../platform/types.js';
  import Button from './Button.svelte';
  import Dropdown from './Dropdown.svelte';
  import LoadingBar from './LoadingBar.svelte';

  interface Props {
    title?: string;
    aside?: Snippet | string;
    menu?: MenuItem[];
    loading?: boolean;
    class?: string;
    children?: Snippet;
  }

  let {
    title,
    aside,
    menu,
    loading = false,
    class: className = '',
    children
  }: Props = $props();
</script>

<section class={['u-panel', className].filter(Boolean).join(' ')}>
  {#if loading}
    <LoadingBar class="u-panel-loadbar" />
  {/if}
  {#if title || aside || (menu && menu.length > 0)}
    <div class="u-panel-head">
      {#if title}
        <h3 class="u-panel-title">{title}</h3>
      {/if}
      <div class="u-panel-aside">
        {#if typeof aside === 'string'}
          <span>{aside}</span>
        {:else if aside}
          {@render aside()}
        {/if}
        {#if menu && menu.length > 0}
          <div class="u-panel-menu">
            <Dropdown items={menu} align="end" attached={false}>
              {#snippet trigger({ toggle })}
                <Button size="sm" variant="ghost" icon="more" label="Panel actions" onclick={toggle} />
              {/snippet}
            </Dropdown>
          </div>
        {/if}
      </div>
    </div>
  {/if}
  {#if children}
    {@render children()}
  {/if}
</section>
