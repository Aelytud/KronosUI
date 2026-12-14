<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { SemanticColor } from '../platform/types.js';
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';
  import Icon from './Icon.svelte';
  import LoadingBar from './LoadingBar.svelte';
  import Tooltip from './Tooltip.svelte';

  /**
   * Grafana panel: flat 1px-ringed surface with a compact header bar (title,
   * quiet info trigger, a plain "Live" word, right controls) and hover-revealed fullscreen view.
   * Pass `live` only when data actually streams in; a refresh timer alone is not "live".
   */
  interface Props {
    title: string;
    description?: string;
    subtitle?: string;
    live?: boolean;
    accent?: SemanticColor;
    loading?: boolean;
    expandable?: boolean;
    controls?: Snippet;
    children?: Snippet;
    class?: string;
  }

  let {
    title,
    description,
    subtitle,
    live = false,
    accent,
    loading = false,
    expandable = true,
    controls,
    children,
    class: className = ''
  }: Props = $props();

  let expanded = $state(false);
</script>

<section
  class={['u-cpanel', accent && 'has-accent', className].filter(Boolean).join(' ')}
  style:--cp-c={accent ? `var(--${accent})` : undefined}
>
  <header class="u-cpanel-head">
    <div class="u-cpanel-title-wrap">
      <h3 class="u-cpanel-title">{title}</h3>
      {#if subtitle}
        <span class="u-cpanel-sub">{subtitle}</span>
      {/if}
      {#if description}
        <Tooltip label={description} side="top">
          <span class="u-cpanel-info" role="img" aria-label={description}>
            <Icon name="info" size={13} />
          </span>
        </Tooltip>
      {/if}
      {#if live}
        <span class="u-chart-live">Live</span>
      {/if}
    </div>

    <div class="u-cpanel-actions">
      {#if controls}
        {@render controls()}
      {/if}
      {#if expandable}
        <Button
          size="sm"
          variant="ghost"
          icon="external"
          label="Expand panel"
          tooltip="Inspect fullscreen"
          onclick={() => (expanded = true)}
        />
      {/if}
    </div>
  </header>

  <div class="u-cpanel-body">
    {#if loading}
      <LoadingBar class="u-panel-loadbar" />
    {/if}
    {#if children}
      {@render children()}
    {/if}
  </div>
</section>

{#if expandable}
  <Dialog
    bind:open={expanded}
    {title}
    description={description ?? subtitle}
    maxWidth="min(1160px, 94vw)"
  >
    <div class="u-cpanel-modal-body">
      {#if children}
        {@render children()}
      {/if}
    </div>
  </Dialog>
{/if}
