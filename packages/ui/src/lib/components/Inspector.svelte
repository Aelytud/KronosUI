<script lang="ts">
  import type { Snippet } from 'svelte';
  import { registerHotkey } from '../platform/hotkeys.svelte.js';
  import Button from './Button.svelte';

  interface Props {
    title: string;
    subtitle?: string;
    status?: Snippet;
    actions?: Snippet;
    /** Shows a close button and closes on Esc. */
    onclose?: () => void;
    /** Identity of what is shown; the content cross-fades when it changes. Defaults to the title. */
    key?: unknown;
    /**
     * Drag the left edge (or focus it and use the arrow keys) to make the panel wider, for
     * long YAML or logs. Double-click resets. On by default.
     */
    resizable?: boolean;
    /** Remembers the width (and the folded state) per name. */
    widthKey?: string;
    /** Show a button that folds the panel into a thin strip at the edge. On by default. */
    collapsible?: boolean;
    children?: Snippet;
  }

  let { title, subtitle, status, actions, onclose, key, resizable = true, widthKey = 'default', collapsible = true, children }: Props = $props();

  const STORE = 'kronos_inspector_width:';
  const MIN = 280;
  const FOLD = 'kronos_inspector_folded:';
  let width = $state<number | null>(null);
  let dragging = $state(false);
  let folded = $state(false);

  $effect(() => {
    const saved = Number(localStorage.getItem(STORE + widthKey));
    width = Number.isFinite(saved) && saved >= MIN ? Math.min(max(), saved) : null;
    folded = collapsible && localStorage.getItem(FOLD + widthKey) === '1';
  });

  function fold(on: boolean): void {
    folded = on;
    if (on) localStorage.setItem(FOLD + widthKey, '1');
    else localStorage.removeItem(FOLD + widthKey);
  }

  /**
   * Wide enough for long YAML and logs: up to 960 px or 55 % of the window. Lists beside it
   * reflow to fewer columns rather than overlap.
   */
  function max(): number {
    return Math.max(MIN, Math.min(960, Math.round(window.innerWidth * 0.55)));
  }

  function set(px: number | null): void {
    width = px == null ? null : Math.round(Math.min(max(), Math.max(MIN, px)));
    if (width == null) localStorage.removeItem(STORE + widthKey);
    else localStorage.setItem(STORE + widthKey, String(width));
  }

  let aside: HTMLElement | undefined = $state();

  function startDrag(e: PointerEvent): void {
    if (e.button !== 0 || !aside) return;
    e.preventDefault();
    const right = aside.getBoundingClientRect().right;
    const handle = e.currentTarget as HTMLElement;
    handle.setPointerCapture(e.pointerId);
    dragging = true;
    const move = (ev: PointerEvent) => set(right - ev.clientX);
    const up = () => {
      dragging = false;
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  }

  function onHandleKey(e: KeyboardEvent): void {
    const now = width ?? aside?.getBoundingClientRect().width ?? 360;
    const step = e.shiftKey ? 80 : 24;
    if (e.key === 'ArrowLeft') set(now + step);
    else if (e.key === 'ArrowRight') set(now - step);
    else if (e.key === 'Home') set(MIN);
    else if (e.key === 'End') set(max());
    else if (e.key === 'Enter' || e.key === 'Escape') set(null);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  const identity = $derived(key ?? title);

  $effect(() => {
    if (!onclose) return;
    const close = onclose;
    return registerHotkey('esc', () => close(), {
      label: 'Close details',
      // Leave Esc to dialogs and menus while one is open.
      when: () => !document.querySelector('[role="dialog"], .u-dropdown.is-open')
    });
  });
</script>

{#if folded}
<aside class="u-inspector is-folded" aria-label={title}>
  <Button size="sm" variant="ghost" icon="chevron-left" label="Show details" tooltip="Show details" onclick={() => fold(false)} />
  <span class="u-inspector-folded-name">{title}</span>
</aside>
{:else}
<aside
  class="u-inspector"
  class:is-resizing={dragging}
  aria-label={title}
  bind:this={aside}
  style:width={width ? `${width}px` : undefined}
>
  {#if resizable}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div
      class="u-inspector-grip"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize panel"
      aria-valuemin={MIN}
      aria-valuenow={width ?? undefined}
      tabindex="0"
      title="Drag to resize · double-click to reset"
      data-nav="off"
      onpointerdown={startDrag}
      ondblclick={() => set(null)}
      onkeydown={onHandleKey}
    ></div>
  {/if}
  {#key identity}
  <div class="u-inspector-swap">
  <div class="u-inspector-head">
    <div class="u-inspector-title">
      <span class="u-inspector-name">{title}</span>
      {#if status}
        {@render status()}
      {/if}
      {#if collapsible}
        <Button size="sm" variant="ghost" icon="chevron-right" label="Fold away" tooltip="Fold away" class="u-inspector-close" onclick={() => fold(true)} />
      {/if}
      {#if onclose}
        <Button size="sm" variant="ghost" icon="x" label="Close" shortcut="esc" class="u-inspector-close" onclick={onclose} />
      {/if}
    </div>
    {#if subtitle}
      <div class="u-inspector-sub">{subtitle}</div>
    {/if}
    {#if actions}
      <div class="u-inspector-actions">{@render actions()}</div>
    {/if}
  </div>
  {#if children}
    {@render children()}
  {/if}
  </div>
  {/key}
</aside>
{/if}
