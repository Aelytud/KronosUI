<script lang="ts" module>
  export type StartState = 'running' | 'done' | 'failed' | 'idle';
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { brandColor, type BrandIcon } from '../brand/match.js';
  import { getKronosTheme } from '../platform/theme.svelte.js';
  import type { StepItem, TimelineItem } from '../platform/types.js';
  import BrandMark from './BrandMark.svelte';
  import Callout from './Callout.svelte';
  import SectionDisclosure from './SectionDisclosure.svelte';
  import Status from './Status.svelte';
  import Steps from './Steps.svelte';
  import Timeline from './Timeline.svelte';

  /**
   * Something is starting (a workspace, a game server): what it is, how far it got, how long it
   * takes and what the cluster says. The thing that starts gives the card its colour.
   */
  interface Props {
    title: string;
    /** Quiet line under the title, e.g. name and node. */
    sub?: string;
    logo?: BrandIcon | null;
    /** Picture instead of a logo. */
    mark?: Snippet;
    /** Colour of the progress; default is the colour of the logo, then the accent. */
    tint?: string;
    state?: StartState;
    /** Word in the corner instead of the clock, e.g. Stopped. */
    word?: string;
    /** Epoch ms of the start: shows a running clock. */
    since?: number;
    steps?: StepItem[];
    current?: number;
    /** What went wrong. */
    problem?: string;
    events?: TimelineItem[];
    /** Quiet sentence at the foot. */
    note?: string;
    /** Buttons at the foot. */
    actions?: Snippet;
    children?: Snippet;
  }
  let {
    title,
    sub,
    logo = null,
    mark,
    tint,
    state: phase = 'running',
    word,
    since,
    steps = [],
    current = 0,
    problem,
    events = [],
    note,
    actions,
    children
  }: Props = $props();

  const color = $derived(tint ?? ((logo && brandColor(logo, getKronosTheme() === 'light' ? 'light' : 'dark')) || 'var(--accent)'));

  let now = $state(Date.now());
  $effect(() => {
    if (phase !== 'running' || since === undefined) return;
    now = Date.now();
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });
  const elapsed = $derived.by(() => {
    const t = Math.max(0, Math.round((now - (since ?? now)) / 1000));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  });

  let eventsOpen = $state(false);
  $effect(() => {
    if (phase === 'failed') eventsOpen = true;
  });
</script>

<section class="u-start" style:--start-c={color}>
  <header class="u-start-head">
    {#if mark}{@render mark()}{:else if logo}<BrandMark icon={logo} size={36} />{/if}
    <div class="u-start-name">
      <h1>{title}</h1>
      {#if sub}<p>{sub}</p>{/if}
    </div>
    <div class="u-start-state" aria-live="polite">
      {#if word || phase === 'failed' || phase === 'done'}
        <Status tone={phase === 'failed' ? 'danger' : phase === 'done' ? 'success' : undefined}>{word ?? (phase === 'failed' ? 'Failed' : 'Running')}</Status>
      {:else if since !== undefined && phase === 'running'}
        <span class="u-start-clock">{elapsed}</span>
      {/if}
    </div>
  </header>

  {#if problem}<Callout tone={phase === 'failed' ? 'danger' : 'info'}>{problem}</Callout>{/if}

  {#if steps.length}
    <Steps vertical items={steps} {current} running={phase === 'running'} failed={phase === 'failed'} tint={color} />
  {/if}

  {@render children?.()}

  {#if events.length}
    <SectionDisclosure title="What the cluster reports" summary={[`${events.length} event${events.length === 1 ? '' : 's'}`]} bind:open={eventsOpen}>
      <div class="u-start-events"><Timeline dense items={events} /></div>
    </SectionDisclosure>
  {/if}

  {#if note || actions}
    <footer class="u-start-foot">
      <span class="u-start-note">{note}</span>
      {#if actions}<div class="u-start-acts">{@render actions()}</div>{/if}
    </footer>
  {/if}
</section>
