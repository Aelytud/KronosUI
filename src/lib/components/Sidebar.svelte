<script lang="ts" module>
  import { getContext } from 'svelte';

  export interface SidebarContext {
    /** True while the sidebar is collapsed to its icon rail. */
    readonly collapsed: boolean;
    /** Opens a collapsed sidebar again. */
    expand: () => void;
  }

  const KEY = Symbol('kronos-sidebar');

  export function getSidebarContext(): SidebarContext | undefined {
    return getContext<SidebarContext | undefined>(KEY);
  }
</script>

<script lang="ts">
  import { setContext, type Snippet } from 'svelte';

  interface Props {
    label?: string;
    secondary?: boolean;
    /** Icon-only state (57px). The width animates; labels are clipped, section labels turn into rules. */
    collapsed?: boolean;
    onexpand?: () => void;
    class?: string;
    header?: Snippet;
    footer?: Snippet;
    children?: Snippet;
  }

  let {
    label = 'Navigation',
    secondary = false,
    collapsed = false,
    onexpand,
    class: className = '',
    header,
    footer,
    children
  }: Props = $props();

  // One highlight for the whole list that glides to the current page, instead of a pill
  // per item that pops in. It follows the item while groups open, lists reflow or the
  // sidebar folds, by re-measuring for a moment after anything in the list changes.
  let body = $state<HTMLDivElement | null>(null);
  let ind = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  let animate = $state(false);

  function target(root: HTMLElement): HTMLElement | null {
    const active = root.querySelector<HTMLElement>('.u-nav-item.is-active');
    // A page inside a closed group: the group's own row stands in for it.
    if (active && !active.closest('.u-nav-region:not(.is-open)')) return active;
    const group = active?.closest('.u-nav-li')?.parentElement?.closest('.u-nav-li')?.querySelector<HTMLElement>(':scope > .u-tooltip > .u-nav-item, :scope > .u-nav-item');
    return group ?? null;
  }

  function measure(): void {
    if (!body) return;
    const t = target(body);
    if (!t || t.offsetHeight === 0) {
      ind = null;
      return;
    }
    const b = body.getBoundingClientRect();
    const r = t.getBoundingClientRect();
    const next = { x: r.left - b.left, y: r.top - b.top + body.scrollTop, w: r.width, h: r.height };
    if (ind && Math.abs(ind.x - next.x) < 0.5 && Math.abs(ind.y - next.y) < 0.5 && Math.abs(ind.w - next.w) < 0.5 && Math.abs(ind.h - next.h) < 0.5) return;
    ind = next;
  }

  $effect(() => {
    const root = body;
    if (!root) return;
    let until = 0;
    let raf = 0;
    const tick = () => {
      measure();
      raf = performance.now() < until ? requestAnimationFrame(tick) : 0;
    };
    const follow = (ms = 340) => {
      until = Math.max(until, performance.now() + ms);
      if (!raf) raf = requestAnimationFrame(tick);
    };
    measure();
    // The first placement does not slide in from nowhere.
    requestAnimationFrame(() => (animate = true));
    const mo = new MutationObserver(() => follow());
    mo.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-current'] });
    const ro = new ResizeObserver(() => follow());
    ro.observe(root);
    const onTransition = () => follow(120);
    root.addEventListener('transitionrun', onTransition);
    root.addEventListener('transitionend', onTransition);
    return () => {
      mo.disconnect();
      ro.disconnect();
      root.removeEventListener('transitionrun', onTransition);
      root.removeEventListener('transitionend', onTransition);
      cancelAnimationFrame(raf);
    };
  });

  setContext<SidebarContext>(KEY, {
    get collapsed() {
      return collapsed;
    },
    expand: () => onexpand?.()
  });
</script>

<aside
  class={['u-sidebar', secondary ? 'is-secondary' : '', collapsed ? 'is-collapsed' : '', className].filter(Boolean).join(' ')}
  data-state={collapsed ? 'collapsed' : 'expanded'}
  aria-label={label}
>
  {#if header}
    <div class="u-sidebar-head">
      {@render header()}
    </div>
  {/if}
  <div class="u-sidebar-body" bind:this={body}>
    <span
      class={['u-sb-ind', ind ? 'is-on' : '', animate ? 'is-animated' : ''].filter(Boolean).join(' ')}
      style={ind ? `transform: translate(${ind.x}px, ${ind.y}px); width: ${ind.w}px; height: ${ind.h}px;` : undefined}
      aria-hidden="true"
    ></span>
    {#if children}
      {@render children()}
    {/if}
  </div>
  {#if footer}
    <div class="u-sidebar-foot">
      {@render footer()}
    </div>
  {/if}
</aside>
