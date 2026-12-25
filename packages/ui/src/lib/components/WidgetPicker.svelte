<script lang="ts" module>
  export interface WidgetOption {
    kind: string;
    label: string;
    description: string;
    /** Heading in the list; options of a group stand together. */
    group?: string;
    /** Size in grid columns and rows. */
    w: number;
    h: number;
  }
</script>

<script lang="ts" generics="T extends WidgetOption">
  import type { Snippet } from 'svelte';
  import Button from './Button.svelte';
  import Drawer from './Drawer.svelte';
  import Icon from './Icon.svelte';
  import ScaledPreview from './ScaledPreview.svelte';
  import Steps from './Steps.svelte';

  /**
   * Drawer to add a card to a DashboardGrid or to change one: choose by looking at real cards,
   * then set it up next to a live preview.
   */
  interface Props {
    open: boolean;
    options: T[];
    /** The chosen option; `null` shows the list. */
    picked: T | null;
    /** Changes a card that is already there: no list and no way back to it. */
    editing?: boolean;
    title?: string;
    description?: string;
    /** The card as it looks before it is set up. */
    preview: Snippet<[T]>;
    /** The card with the values of the form. */
    live: Snippet<[T]>;
    /** Fields of the chosen option. */
    form: Snippet<[T]>;
    canSave?: boolean;
    /** While editing, every change already counts: "Done" instead of "Save", and `onsave` is not called. */
    autosave?: boolean;
    /** Puts the settings of the card back to how a new one starts. Shows the button for it while editing. */
    onreset?: (option: T) => void;
    canReset?: boolean;
    /** As on the DashboardGrid the cards go to. */
    rowHeight?: number;
    gap?: number;
    addLabel?: string;
    onpick?: (option: T) => void;
    onsave: (option: T) => void;
  }
  let {
    open = $bindable(),
    options,
    picked = $bindable(),
    editing = false,
    title = 'Add a widget',
    description = 'Each one shows your own data. Pick one to set it up.',
    preview,
    live,
    form,
    canSave = true,
    autosave = false,
    onreset,
    canReset = true,
    rowHeight = 56,
    gap = 16,
    addLabel = 'Add',
    onpick,
    onsave
  }: Props = $props();

  const groups = $derived.by(() => {
    const out: { name: string; items: T[] }[] = [];
    for (const o of options) {
      const name = o.group ?? '';
      const group = out.find((g) => g.name === name);
      if (group) group.items.push(o);
      else out.push({ name, items: [o] });
    }
    return out;
  });

  function pick(o: T): void {
    picked = o;
    onpick?.(o);
  }
</script>

<Drawer bind:open size="xl" title={picked ? picked.label : title} description={picked ? picked.description : description} onclose={() => (picked = null)}>
  {#if !editing}
    <div class="u-wpick-steps"><Steps numbered items={[{ label: 'Choose' }, { label: 'Set it up' }]} current={picked ? 1 : 0} onselect={() => (picked = null)} /></div>
  {/if}
  {#if !picked}
    {#each groups as g (g.name)}
      <section class="u-wpick-group">
        {#if g.name}<h3>{g.name}</h3>{/if}
        <ul class="u-wpick-grid">
          {#each g.items as o (o.kind)}
            <li>
              <button type="button" class="u-wpick-tile" onclick={() => pick(o)}>
                <span class="u-wpick-stage"><ScaledPreview w={o.w} h={o.h} maxWidth={272} maxHeight={150} {rowHeight} {gap}>{@render preview(o)}</ScaledPreview></span>
                <span class="u-wpick-name">{o.label}</span>
                <span class="u-wpick-desc">{o.description}</span>
              </button>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  {:else}
    <div class="u-wpick-edit">
      <div class="u-wpick-form">{@render form(picked)}</div>
      <div class="u-wpick-stage is-live" aria-label="Preview">
        <ScaledPreview w={picked.w} h={picked.h} maxWidth={420} maxHeight={380} {rowHeight} {gap}>{@render live(picked)}</ScaledPreview>
      </div>
    </div>
  {/if}
  {#snippet footer()}
    {#if picked}
      {#if !editing}<button type="button" class="u-flow-link u-wpick-back" onclick={() => (picked = null)}><Icon name="chevron-left" size={14} />Choose another</button>{/if}
      {#if editing && onreset}<span class="u-wpick-reset"><Button variant="ghost" icon="undo" disabled={!canReset} onclick={() => picked && onreset(picked)}>Reset settings</Button></span>{/if}
      {#if editing && autosave}
        <Button variant="primary" onclick={() => (open = false)}>Done</Button>
      {:else}
        <Button variant="primary" disabled={!canSave} onclick={() => picked && onsave(picked)}>{editing ? 'Save' : addLabel}</Button>
      {/if}
    {:else}
      <Button variant="ghost" onclick={() => (open = false)}>Close</Button>
    {/if}
  {/snippet}
</Drawer>
