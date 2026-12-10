<script lang="ts" module>
  import type { RailIconName } from '../platform/types.js';

  export type WidgetSpan = 1 | 2 | 'full';

  export interface WidgetInstance {
    id: string;
    type: string;
    title?: string;
    span?: WidgetSpan;
    config?: Record<string, unknown>;
  }

  export interface WidgetCatalogEntry {
    type: string;
    label: string;
    description: string;
    defaultSpan?: WidgetSpan;
    icon?: RailIconName;
    defaultConfig?: Record<string, unknown>;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { IconName } from '../platform/types.js';
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';
  import EmptyState from './EmptyState.svelte';
  import Icon from './Icon.svelte';

  interface Props {
    widgets: WidgetInstance[];
    catalog: WidgetCatalogEntry[];
    editable?: boolean;
    editing?: boolean;
    saving?: boolean;
    onsave?: (widgets: WidgetInstance[]) => void | Promise<void>;
    onreset?: () => void | Promise<void>;
    renderWidget: Snippet<[WidgetInstance, boolean]>;
    class?: string;
  }

  let {
    widgets = $bindable([]),
    catalog,
    editable = true,
    editing = $bindable(false),
    saving = false,
    onsave,
    onreset,
    renderWidget,
    class: className = ''
  }: Props = $props();

  let addOpen = $state(false);
  let dragIdx = $state<number | null>(null);

  function spanClass(span: WidgetSpan | undefined): string {
    if (span === 'full') return 'is-span-full';
    if (span === 2) return 'is-span-2';
    return 'is-span-1';
  }

  function cycleSpan(idx: number): void {
    const order: WidgetSpan[] = [1, 2, 'full'];
    const current = widgets[idx]?.span ?? 1;
    const next = order[(order.indexOf(current) + 1) % order.length] ?? 1;
    widgets = widgets.map((w, i) => (i === idx ? { ...w, span: next } : w));
  }

  function move(idx: number, delta: -1 | 1): void {
    const target = idx + delta;
    if (target < 0 || target >= widgets.length) return;
    const copy = [...widgets];
    const [item] = copy.splice(idx, 1);
    if (!item) return;
    copy.splice(target, 0, item);
    widgets = copy;
  }

  function remove(idx: number): void {
    widgets = widgets.filter((_, i) => i !== idx);
  }

  function addWidget(entry: WidgetCatalogEntry): void {
    const id = `${entry.type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    widgets = [
      ...widgets,
      {
        id,
        type: entry.type,
        title: entry.label,
        span: entry.defaultSpan ?? 1,
        config: entry.defaultConfig ? { ...entry.defaultConfig } : {}
      }
    ];
    addOpen = false;
  }

  function onDrop(targetIdx: number): void {
    if (dragIdx === null || dragIdx === targetIdx) {
      dragIdx = null;
      return;
    }
    const copy = [...widgets];
    const [item] = copy.splice(dragIdx, 1);
    if (item) {
      copy.splice(targetIdx, 0, item);
      widgets = copy;
    }
    dragIdx = null;
  }
</script>

<div class={['u-wgrid-wrap', editing ? 'is-editing' : '', className].filter(Boolean).join(' ')}>
  {#if editable && editing}
    <div class="u-wgrid-bar">
      <div class="u-wgrid-bar-left">
        <Icon name="sliders" size={16} />
        <span>Customizing Home — reorder cards, resize columns, or add new widgets.</span>
      </div>
      <div class="u-wgrid-bar-actions">
        <Button size="sm" variant="secondary" icon="plus" onclick={() => (addOpen = true)}>
          Add widget
        </Button>
        {#if onreset}
          <Button size="sm" variant="ghost" onclick={() => void onreset?.()}>
            Reset default
          </Button>
        {/if}
        {#if onsave}
          <Button
            size="sm"
            variant="primary"
            icon="save"
            loading={saving}
            onclick={() => void onsave?.(widgets)}
          >
            Save layout
          </Button>
        {/if}
      </div>
    </div>
  {/if}

  {#if widgets.length === 0}
    <EmptyState title="No widgets on Home" description="Add widgets to build your custom home dashboard.">
      {#snippet action()}
        {#if editable}
          <Button
            variant="primary"
            icon="plus"
            onclick={() => {
              editing = true;
              addOpen = true;
            }}
          >
            Add widget
          </Button>
        {/if}
      {/snippet}
    </EmptyState>
  {:else}
    <div class="u-wgrid">
      {#each widgets as widget, idx (widget.id)}
        <div
          class={['u-wgrid-cell', spanClass(widget.span)].join(' ')}
          role="region"
          aria-label={widget.title ?? widget.type}
          draggable={editing}
          ondragstart={() => (dragIdx = idx)}
          ondragover={(e) => editing && e.preventDefault()}
          ondrop={() => editing && onDrop(idx)}
        >
          {#if editing}
            <div class="u-wgrid-controls">
              <span class="u-wgrid-drag-label">{widget.title ?? widget.type}</span>
              <div class="u-wgrid-btns">
                <Button
                  size="sm"
                  variant="ghost"
                  icon="arrow-left"
                  disabled={idx === 0}
                  onclick={() => move(idx, -1)}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  icon="arrow-right"
                  disabled={idx === widgets.length - 1}
                  onclick={() => move(idx, 1)}
                />
                <Button size="sm" variant="ghost" onclick={() => cycleSpan(idx)}>
                  {widget.span === 'full' ? 'Full' : `${widget.span ?? 1} col`}
                </Button>
                <Button size="sm" variant="ghost" icon="trash" onclick={() => remove(idx)} />
              </div>
            </div>
          {/if}
          {@render renderWidget(widget, editing)}
        </div>
      {/each}
    </div>
  {/if}
</div>

<Dialog bind:open={addOpen} title="Add Home widget">
  <div class="u-wgrid-catalog">
    {#each catalog as entry (entry.type)}
      <button type="button" class="u-card is-clickable u-wgrid-cat-item" onclick={() => addWidget(entry)}>
        <div class="u-card-row">
          <div class="u-wgrid-cat-main">
            {#if entry.icon}
              <Icon name={entry.icon as IconName} size={18} />
            {/if}
            <div>
              <div class="u-card-title">{entry.label}</div>
              <div class="u-card-desc">{entry.description}</div>
            </div>
          </div>
          <Icon name="plus" size={16} />
        </div>
      </button>
    {/each}
  </div>
</Dialog>
