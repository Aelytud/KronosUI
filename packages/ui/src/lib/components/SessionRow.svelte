<script lang="ts">
  /**
   * One thing you can open or start, as a launcher row: its logo, its name, a short state and,
   * when the row is the current one, what Enter does ("Switch to ↵"). Used by Keto's launcher
   * and by every place that lists Keto sessions (Autoland), so they look and behave the same.
   */
  import type { Snippet } from 'svelte';
  import BrandMark from './BrandMark.svelte';
  import Icon from './Icon.svelte';
  import type { RailIconName } from '../platform/types.js';
  import type { BrandIcon } from '../brand/match.js';

  interface Props {
    title: string;
    /** Brand logo; without one the first two letters of the title show. */
    icon?: BrandIcon | null;
    /** Line icon shown when there is no brand mark (never letters in place of a logo). */
    fallbackIcon?: RailIconName;
    /** Short state next to the name: "running · 1 h left", "your files are waiting". */
    meta?: string;
    /** Something is happening (starting, pulling): a small spinner before the meta. */
    busy?: boolean;
    /** The meta is a failure. */
    bad?: boolean;
    /** Not available right now: the name dims. */
    off?: boolean;
    /** What opening it does, shown when the row is current or hovered: "Switch to ↵". */
    action?: string;
    /** The keyboard cursor is on this row. */
    current?: boolean;
    href?: string;
    external?: boolean;
    onclick?: () => void;
    onpointermove?: () => void;
    tabindex?: number;
    leading?: Snippet;
  }
  let { title, icon = null, fallbackIcon = 'window', meta, busy = false, bad = false, off = false, action, current = false, href, external = false, onclick, onpointermove, tabindex, leading }: Props = $props();
</script>

{#snippet body()}
  <span class="u-srow-logo">
    {#if leading}{@render leading()}{:else if icon}<BrandMark {icon} size={20} />{:else}<Icon name={fallbackIcon} size={18} class="u-srow-fallback" />{/if}
  </span>
  <span class="u-srow-name" class:is-off={off}>{title}</span>
  <span class="u-srow-meta" class:is-bad={bad}>{#if busy}<span class="u-srow-spin" aria-hidden="true"></span>{/if}{meta ?? ''}</span>
  {#if action}<span class="u-srow-act">{action}</span>{/if}
{/snippet}

{#if href}
  <a class="u-srow" class:is-current={current} {href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} {tabindex} {onpointermove}>{@render body()}</a>
{:else}
  <button type="button" class="u-srow" class:is-current={current} {tabindex} {onclick} {onpointermove}>{@render body()}</button>
{/if}

<style>
  .u-srow { display: flex; align-items: center; gap: 12px; width: 100%; height: 46px; padding: 0 10px 0 7px; border: 0; border-radius: 10px; background: none; color: var(--ink); font: inherit; text-align: left; text-decoration: none; cursor: pointer; transition: background-color 120ms ease; }
  .u-srow:hover, .u-srow.is-current { background: var(--bg-100); }
  .u-srow:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
  .u-srow-logo { display: grid; place-items: center; flex: none; width: 36px; height: 36px; border-radius: 8px; background: var(--bg-100); box-shadow: inset 0 0 0 1px var(--line-strong); }
  .u-srow:hover .u-srow-logo, .u-srow.is-current .u-srow-logo { background: var(--bg-000); }
  .u-srow :global(.u-srow-fallback) { color: var(--ink-muted); }
  .u-srow-name { font-size: 15px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .u-srow-name.is-off { color: var(--ink-muted); }
  .u-srow-meta { display: inline-flex; align-items: center; gap: 6px; flex: 1; min-width: 0; color: var(--ink-muted); font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .u-srow-meta.is-bad { color: var(--danger); }
  .u-srow-act { font-size: 13px; color: var(--ink-muted); white-space: nowrap; visibility: hidden; }
  .u-srow:hover .u-srow-act, .u-srow.is-current .u-srow-act, .u-srow:focus-visible .u-srow-act { visibility: visible; }
  .u-srow-spin { width: 10px; height: 10px; flex: none; border-radius: 50%; border: 1.5px solid var(--line-strong); border-top-color: var(--ink); animation: u-srow-spin 800ms linear infinite; }
  @keyframes u-srow-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .u-srow-spin { animation-duration: 2.4s; } }
</style>
