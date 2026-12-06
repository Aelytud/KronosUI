<script lang="ts" module>
  import type { Tone } from '../platform/types.js';

  export interface NotificationItem {
    id: string;
    title: string;
    detail?: string;
    /** Epoch ms. */
    time: number;
    tone?: Tone;
    /** Short state in the tone colour before the detail, e.g. Firing or Resolved. */
    status?: string;
    href?: string;
    read?: boolean;
  }
</script>

<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { flip } from 'svelte/animate';
  import { fade, fly, scale, slide } from 'svelte/transition';
  import { reducedMotion } from '../platform/motion.js';
  import type { IconName } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import Tooltip from './Tooltip.svelte';

  /**
   * The bell in the top bar. The unread count sits next to it as a number
   * and the bell rings when something new arrives. The popover groups what
   * happened by day, newest first, as flat rows split by hairlines; unread rows
   * are in full ink, read ones step back.
   * Each row can be marked read or unread, or dismissed, from its hover
   * actions or the keyboard (r, Delete).
   */
  interface Props {
    items: NotificationItem[];
    /** Called with ids the reader marked read (one, or all unread). */
    onread?: (ids: string[]) => void;
    /** Called with an id the reader marked unread again. */
    onunread?: (id: string) => void;
    /** Called with ids the reader dismissed; omit to hide dismissing. */
    ondismiss?: (ids: string[]) => void;
    /** "View all" target, e.g. an alerts or activity page. */
    href?: string;
    /** Link to notification settings, shown as a gear in the header. */
    settingsHref?: string;
    /** Follow an item's href; defaults to a plain navigation. */
    onnavigate?: (href: string) => void;
    class?: string;
  }

  let { items, onread, onunread, ondismiss, href, settingsHref, onnavigate, class: className = '' }: Props = $props();

  let open = $state(false);
  let rootEl = $state<HTMLDivElement | null>(null);
  let popEl = $state<HTMLDivElement | null>(null);
  let listEl = $state<HTMLDivElement | null>(null);
  let filter = $state<'all' | 'unread'>('all');
  let now = $state(Date.now());
  let ringing = $state(false);
  let edge = $state({ top: false, bottom: false });
  const dur = (ms: number) => (reducedMotion() ? 0 : ms);

  const sorted = $derived(items.slice().sort((a, b) => b.time - a.time));
  const unread = $derived(sorted.filter((n) => !n.read));
  const shown = $derived(filter === 'unread' ? unread : sorted);
  const urgent = $derived(unread.some((n) => n.tone === 'danger'));

  // Group by calendar day: Today, Yesterday, then dates.
  const groups = $derived.by(() => {
    const day = (t: number) => new Date(t).toDateString();
    const today = day(now);
    const yesterday = day(now - 86_400_000);
    const out: { label: string; items: NotificationItem[] }[] = [];
    for (const n of shown) {
      const d = day(n.time);
      const label = d === today ? 'Today' : d === yesterday ? 'Yesterday' : new Date(n.time).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
      const g = out.at(-1);
      if (g?.label === label) g.items.push(n);
      else out.push({ label, items: [n] });
    }
    return out;
  });

  // Ring when the unread count goes up after the first render, not on load.
  let lastUnread: number | null = null;
  $effect(() => {
    const n = unread.length;
    untrack(() => {
      if (lastUnread !== null && n > lastUnread && !reducedMotion()) {
        ringing = false;
        void tick().then(() => (ringing = true));
      }
      lastUnread = n;
    });
  });

  // Relative times stay true while the popover is open.
  $effect(() => {
    if (!open) return;
    now = Date.now();
    const t = setInterval(() => (now = Date.now()), 30_000);
    return () => clearInterval(t);
  });

  const ICON: Record<string, IconName> = { danger: 'alert-circle', warning: 'alert-triangle', success: 'check-circle', info: 'info' };
  function ago(t: number): string {
    const s = Math.max(0, (now - t) / 1000);
    if (s < 60) return 'now';
    if (s < 3600) return `${Math.floor(s / 60)} min`;
    if (s < 86400) return `${Math.floor(s / 3600)} h`;
    return `${Math.floor(s / 86400)} d`;
  }
  const exact = (t: number) => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  async function toggle(e?: MouseEvent): Promise<void> {
    open = !open;
    if (open) {
      await tick();
      updateEdges();
      // Keyboard users land on the first row; a mouse click leaves focus on the bell.
      if (e && e.detail === 0) popEl?.querySelector<HTMLElement>('[data-row]')?.focus();
    }
  }
  function go(n: NotificationItem): void {
    if (!n.read) onread?.([n.id]);
    if (!n.href) return;
    open = false;
    if (onnavigate) onnavigate(n.href);
    else location.href = n.href;
  }
  function flipRead(n: NotificationItem): void {
    if (n.read) onunread?.(n.id);
    else onread?.([n.id]);
  }
  function updateEdges(): void {
    if (!listEl) return;
    edge = { top: listEl.scrollTop > 2, bottom: listEl.scrollTop + listEl.clientHeight < listEl.scrollHeight - 2 };
  }

  function onRowKey(e: KeyboardEvent, n: NotificationItem): void {
    if (e.key === 'r') {
      e.preventDefault();
      flipRead(n);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && ondismiss) {
      e.preventDefault();
      const rows = [...(popEl?.querySelectorAll<HTMLElement>('[data-row]') ?? [])];
      const at = rows.indexOf(e.currentTarget as HTMLElement);
      ondismiss([n.id]);
      void tick().then(() => popEl?.querySelectorAll<HTMLElement>('[data-row]')[Math.min(at, rows.length - 2)]?.focus());
    }
  }

  $effect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootEl && e.target instanceof Node && !rootEl.contains(e.target)) open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        open = false;
        rootEl?.querySelector<HTMLElement>('.u-notif-bell')?.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const rows = [...(popEl?.querySelectorAll<HTMLElement>('[data-row]') ?? [])];
        if (!rows.length) return;
        e.preventDefault();
        const at = rows.indexOf(document.activeElement as HTMLElement);
        rows[e.key === 'ArrowDown' ? (at + 1) % rows.length : (at - 1 + rows.length) % rows.length]?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  });
</script>

<div bind:this={rootEl} class={['u-notif', open && 'is-open', className].filter(Boolean).join(' ')}>
  <Tooltip label={open ? undefined : unread.length ? `${unread.length} unread` : 'Notifications'} side="bottom">
    <button
      type="button"
      class={['u-notif-bell', unread.length && 'has-unread', urgent && 'is-urgent', ringing && 'is-ringing'].filter(Boolean).join(' ')}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={unread.length ? `Notifications, ${unread.length} unread` : 'Notifications'}
      onclick={toggle}
      onanimationend={() => (ringing = false)}
    >
      <Icon name="bell" size={18} />
      {#if unread.length}
        {#key unread.length}<span class="u-notif-count" in:fly={{ y: -6, duration: dur(220) }}>{unread.length > 99 ? '99+' : unread.length}</span>{/key}
      {/if}
    </button>
  </Tooltip>

  {#if open}
    <div
      bind:this={popEl}
      class="u-notif-pop u-menu"
      role="dialog"
      aria-label="Notifications"
      in:scale={{ start: 0.96, opacity: 0, duration: dur(180), easing: cubicOut }}
      out:scale={{ start: 0.97, opacity: 0, duration: dur(110), easing: cubicIn }}
    >
      <div class="u-notif-head">
        <span class="u-notif-title">Notifications</span>
        <div class="u-notif-tabs" role="tablist" style:--tab={filter === 'all' ? 0 : 1}>
          <span class="u-notif-tab-ink" aria-hidden="true"></span>
          <button type="button" role="tab" aria-selected={filter === 'all'} class:is-on={filter === 'all'} onclick={() => (filter = 'all')}>All</button>
          <button type="button" role="tab" aria-selected={filter === 'unread'} class:is-on={filter === 'unread'} onclick={() => (filter = 'unread')}>
            Unread{#if unread.length}<span class="u-notif-tab-n">{unread.length}</span>{/if}
          </button>
        </div>
        {#if settingsHref}
          <Tooltip label="Notification settings" side="bottom">
            <a class="u-notif-gear" href={settingsHref} aria-label="Notification settings" onclick={() => (open = false)}><Icon name="settings" size={16} /></a>
          </Tooltip>
        {/if}
      </div>

      <div
        class={['u-notif-list', edge.top && 'is-top', edge.bottom && 'is-bottom'].filter(Boolean).join(' ')}
        bind:this={listEl}
        onscroll={updateEdges}
      >
        {#each groups as g (g.label)}
          <section class="u-notif-group" transition:slide={{ duration: dur(180) }}>
            <h3 class="u-notif-day">{g.label}</h3>
            {#each g.items as n, i (n.id)}
              <div
                class={['u-notif-row', !n.read && 'is-unread'].filter(Boolean).join(' ')}
                animate:flip={{ duration: dur(220) }}
                in:fly={{ y: -6, duration: dur(200), delay: dur(Math.min(i, 6) * 25) }}
                out:fly={{ x: 24, duration: dur(180) }}
              >
                <button type="button" data-row class="u-notif-main" onclick={() => go(n)} onkeydown={(e) => onRowKey(e, n)}>
                  <span class={['u-notif-icon', n.tone && `is-${n.tone}`].filter(Boolean).join(' ')}><Icon name={ICON[n.tone ?? ''] ?? 'bell'} size={20} /></span>
                  <span class="u-notif-text">
                    <span class="u-notif-name">{n.title}</span>
                    {#if n.status || n.detail}
                      <span class="u-notif-detail">
                        {#if n.status}<span class={['u-notif-status', n.tone && `is-${n.tone}`].filter(Boolean).join(' ')}>{n.status}</span>{/if}
                        {#if n.status && n.detail}<span aria-hidden="true">·</span>{/if}
                        {#if n.detail}<span class="u-notif-detail-text">{n.detail}</span>{/if}
                      </span>
                    {/if}
                  </span>
                  <time class="u-notif-time" datetime={new Date(n.time).toISOString()} title={exact(n.time)}>{ago(n.time)}</time>
                </button>
                <span class="u-notif-acts">
                  {#if onread || onunread}
                    <Tooltip label={n.read ? 'Mark unread' : 'Mark read'} shortcut="r" side="top">
                      <button type="button" class="u-notif-act" tabindex="-1" aria-label={n.read ? 'Mark unread' : 'Mark read'} onclick={() => flipRead(n)}>
                        <Icon name={n.read ? 'mail' : 'check'} size={14} />
                      </button>
                    </Tooltip>
                  {/if}
                  {#if ondismiss}
                    <Tooltip label="Dismiss" shortcut="Delete" side="top">
                      <button type="button" class="u-notif-act" tabindex="-1" aria-label="Dismiss" onclick={() => ondismiss([n.id])}>
                        <Icon name="x" size={14} />
                      </button>
                    </Tooltip>
                  {/if}
                </span>
              </div>
            {/each}
          </section>
        {:else}
          <div class="u-notif-empty" in:fade={{ duration: dur(200) }}>
            <span class="u-notif-empty-mark"><Icon name={filter === 'unread' ? 'check' : 'bell'} size={20} /></span>
            <span class="u-notif-empty-title">{filter === 'unread' ? 'You are all caught up' : 'No notifications'}</span>
            <span class="u-notif-empty-sub">{filter === 'unread' ? 'New alerts and sign-ins land here.' : 'Alerts, updates and sign-ins will show up here.'}</span>
          </div>
        {/each}
      </div>

      <div class="u-notif-foot">
        <button type="button" disabled={!unread.length} onclick={() => onread?.(unread.map((n) => n.id))}>
          <Icon name="check" size={14} /> Mark all read
        </button>
        {#if ondismiss && sorted.some((n) => n.read)}
          <button type="button" onclick={() => ondismiss(sorted.filter((n) => n.read).map((n) => n.id))}>Clear read</button>
        {/if}
        <span class="u-notif-spacer"></span>
        {#if href}
          <a {href} onclick={() => (open = false)}>View all <Icon name="arrow-right" size={14} /></a>
        {/if}
      </div>
    </div>
  {/if}
</div>
