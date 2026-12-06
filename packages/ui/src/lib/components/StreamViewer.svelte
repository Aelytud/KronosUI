<script lang="ts" module>
  import type { IconName, RailIconName } from '../platform/types.js';

  export interface StreamTool {
    id: string;
    label: string;
    icon: IconName | RailIconName;
    /** Pressed state for toggles (audio, clipboard sync). */
    active?: boolean;
    danger?: boolean;
    disabled?: boolean;
    onSelect: () => void;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fly } from 'svelte/transition';
  import Icon from './Icon.svelte';
  import { reducedMotion } from '../platform/motion.js';

  /**
   * The frame around a streamed desktop or app: the stream fills it, a
   * toolbar floats on one edge and folds into a handle so it never covers
   * the work, and fullscreen is one key away. The stream itself (iframe,
   * canvas, video) is the children.
   */
  interface Props {
    /** The stream element. */
    children: Snippet;
    title?: string;
    tools?: StreamTool[];
    /** Connection quality, drawn as the latency next to the title. */
    latency?: number | null;
    /** Overlay while connecting or after a drop. */
    status?: 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
    onreconnect?: () => void;
    /** Edge the toolbar sits on. */
    edge?: 'left' | 'right' | 'top';
    height?: string;
    class?: string;
  }

  let {
    children,
    title,
    tools = [],
    latency = null,
    status = 'connected',
    onreconnect,
    edge = 'left',
    height = '560px',
    class: className = ''
  }: Props = $props();

  let root = $state<HTMLDivElement | null>(null);
  let open = $state(true);
  let full = $state(false);
  const dur = (ms: number) => (reducedMotion() ? 0 : ms);

  $effect(() => {
    const on = () => (full = document.fullscreenElement === root);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  });
  function toggleFull(): void {
    if (!root) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.requestFullscreen?.();
  }
  const latTone = $derived(latency === null ? '' : latency < 60 ? 'is-success' : latency < 150 ? 'is-warning' : 'is-danger');
  const dir = $derived(edge === 'top' ? { y: -8 } : { x: edge === 'left' ? -8 : 8 });
</script>

<div
  bind:this={root}
  class={['u-stream', `is-edge-${edge}`, full && 'is-full', className].filter(Boolean).join(' ')}
  style:height={full ? undefined : height}
>
  <div class="u-stream-canvas">{@render children()}</div>

  {#if status !== 'connected'}
    <div class="u-stream-veil" role="status">
      {#if status === 'disconnected'}
        <Icon name="plug" size={22} />
        <span>The session disconnected</span>
        {#if onreconnect}<button type="button" class="u-stream-btn" onclick={onreconnect}>Reconnect</button>{/if}
      {:else}
        <Icon name="spinner" size={22} class="u-spin" />
        <span>{status === 'connecting' ? 'Connecting' : 'Connection lost, retrying'}</span>
      {/if}
    </div>
  {/if}

  <div class="u-stream-dock">
    {#if open}
      <div class="u-stream-bar" role="toolbar" aria-label="Session tools" transition:fly={{ ...dir, duration: dur(180) }}>
        {#if title || latency !== null}
          <div class="u-stream-meta">
            {#if title}<span class="u-stream-title">{title}</span>{/if}
            {#if latency !== null}<span class={['u-stream-lat', latTone].join(' ')}>{latency} ms</span>{/if}
          </div>
        {/if}
        {#each tools as t (t.id)}
          <button
            type="button"
            class={['u-stream-tool', t.active && 'is-active', t.danger && 'is-danger'].filter(Boolean).join(' ')}
            aria-label={t.label}
            title={t.label}
            aria-pressed={t.active}
            disabled={t.disabled}
            onclick={t.onSelect}
          >
            <Icon name={t.icon as IconName} size={18} />
          </button>
        {/each}
        <button type="button" class="u-stream-tool" aria-label={full ? 'Exit fullscreen' : 'Fullscreen'} title={full ? 'Exit fullscreen' : 'Fullscreen'} onclick={toggleFull}>
          <Icon name={full ? 'minus' : 'monitor'} size={18} />
        </button>
      </div>
    {/if}
    <button type="button" class="u-stream-handle" aria-expanded={open} aria-label={open ? 'Hide toolbar' : 'Show toolbar'} onclick={() => (open = !open)}>
      <Icon name={edge === 'top' ? (open ? 'chevron-up' : 'chevron-down') : (edge === 'left') === open ? 'chevron-left' : 'chevron-right'} size={14} />
    </button>
  </div>
</div>
