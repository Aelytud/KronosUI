<script lang="ts">
  import type { BrandIcon } from '../brand/match.js';
  import BrandMark from './BrandMark.svelte';
  import type { Snippet } from 'svelte';
  import type { IconName, RailIconName } from '../platform/types.js';
  import Icon from './Icon.svelte';

  /**
   * A running workspace or desktop session: a live preview, what it is, how
   * long it has run, and what it costs. The preview opens it; the actions sit
   * under it. Starting sessions show progress in place of the preview.
   */
  type State = 'starting' | 'running' | 'paused' | 'stopping' | 'stopped' | 'error';

  interface Props {
    name: string;
    /** Image or host: "kasmweb/firefox:1.16" or "pve-01". */
    detail?: string;
    state: State;
    /** Preview image URL, refreshed by the page as it likes. */
    thumbnail?: string;
    /** Mark for the workspace when there is no preview. */
    icon?: IconName | RailIconName;
    /** Logo from the brand icon pack; wins over icon. */
    brand?: BrandIcon | null;
    hue?: number;
    /** Epoch ms the session started; drives the live duration. */
    started?: number;
    /** 0–1 while starting. */
    progress?: number;
    /** Short facts: ["2 vCPU", "4 GB", "Frankfurt"]. */
    facts?: string[];
    /** Opens the stream; shown as the preview's call to action. */
    onopen?: () => void;
    openLabel?: string;
    /** Buttons under the card, e.g. pause and delete. */
    actions?: Snippet;
    error?: string;
    class?: string;
  }

  let {
    name,
    detail,
    state: phase,
    thumbnail,
    icon = 'monitor',
    brand = null,
    hue = 220,
    started,
    progress,
    facts = [],
    onopen,
    openLabel,
    actions,
    error,
    class: className = ''
  }: Props = $props();

  const WORD: Record<State, string> = {
    starting: 'Starting',
    running: 'Running',
    paused: 'Paused',
    stopping: 'Stopping',
    stopped: 'Stopped',
    error: 'Failed'
  };
  const TONE: Record<State, string> = {
    starting: 'info',
    running: 'success',
    paused: 'warning',
    stopping: 'info',
    stopped: '',
    error: 'danger'
  };

  let now = $state(Date.now());
  $effect(() => {
    if (!started || phase === 'stopped') return;
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });
  const duration = $derived.by(() => {
    if (!started) return '';
    const s = Math.max(0, Math.floor((now - started) / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m}:${String(s % 60).padStart(2, '0')}`;
  });
  const openable = $derived(Boolean(onopen) && (phase === 'running' || phase === 'paused'));
  const cta = $derived(openLabel ?? (phase === 'paused' ? 'Resume' : 'Open'));
  let broken = $state(false);
</script>

<article class={['u-session', `is-${phase}`, className].filter(Boolean).join(' ')} style:--h={hue}>
  <button type="button" class="u-session-shot" disabled={!openable} onclick={onopen} aria-label="{cta} {name}">
    {#if thumbnail && !broken && phase !== 'starting'}
      <img src={thumbnail} alt="" onerror={() => (broken = true)} />
    {:else}
      <span class="u-session-blank">
        <span class="u-session-mark">{#if brand}<BrandMark icon={brand} size={24} />{:else}<Icon name={icon as IconName} size={22} />{/if}</span>
      </span>
    {/if}
    {#if phase === 'starting'}
      <span class="u-session-progress" aria-hidden="true">
        <span style:width="{Math.round((progress ?? 0) * 100)}%"></span>
      </span>
    {/if}
    {#if openable}
      <span class="u-session-cta"><Icon name={phase === 'paused' ? 'play' : 'arrow-up-right'} size={16} /> {cta}</span>
    {/if}
  </button>
  <div class="u-session-body">
    <div class="u-session-head">
      <span class="u-session-name">{name}</span>
      <span class={['u-session-state', TONE[phase] && `is-${TONE[phase]}`].filter(Boolean).join(' ')}>
        {#if phase === 'starting' || phase === 'stopping'}<Icon name="spinner" size={12} class="u-spin" />{/if}
        {WORD[phase]}{#if phase === 'starting' && progress !== undefined}&nbsp;{Math.round(progress * 100)} %{/if}
      </span>
    </div>
    {#if detail}<span class="u-session-detail">{detail}</span>{/if}
    {#if error && phase === 'error'}<span class="u-session-error">{error}</span>{/if}
    <div class="u-session-facts">
      {#if duration && phase !== 'stopped' && phase !== 'error'}<span><Icon name="clock" size={13} /> {duration}</span>{/if}
      {#each facts as f (f)}<span>{f}</span>{/each}
    </div>
    {#if actions}<div class="u-session-actions">{@render actions()}</div>{/if}
  </div>
</article>
