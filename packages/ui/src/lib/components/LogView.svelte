<script lang="ts">
  import { LOG_LEVELS, bucketLogs, levelOf, logsToText, markLog, matchesLog, parseLogQuery, toggleLogTerm, type LogLevel } from '../platform/logs.js';
  import { pushToast } from '../platform/toast.svelte.js';
  import type { LogLine, MenuItem } from '../platform/types.js';
  import Button from './Button.svelte';
  import Dropdown from './Dropdown.svelte';
  import Icon from './Icon.svelte';
  import Input from './Input.svelte';
  import Popover from './Popover.svelte';
  import Switch from './Switch.svelte';

  /**
   * A live log with filters. The search field takes words, "phrases", -exclusions, /patterns/,
   * `level:` and `source:` (see platform/logs.ts); levels, sources and the time range are also
   * one click away. A click on a source shows only that one, with Alt it leaves it out. Lines
   * with `at` get bars over time; a click on a bar narrows the list to that slice.
   */
  interface Props {
    lines: LogLine[];
    /** Height of the list in px, or 'fill' to take all the space the parent column leaves. */
    height?: number | 'fill';
    follow?: boolean;
    wrap?: boolean;
    defaultLevel?: 'all' | 'warn' | 'error';
    /** Lowest level shown; bindable so a page can drive a histogram or URL from the same filter. */
    level?: 'all' | 'warn' | 'error';
    query?: string;
    hotkey?: string;
    /** Placeholder lines until the first lines arrive. */
    loading?: boolean;
    /** Name of the downloaded file, without the ending. */
    fileName?: string;
  }

  let {
    loading = false,
    lines,
    height = 360,
    follow = $bindable(true),
    wrap = $bindable(false),
    defaultLevel = 'all',
    level = $bindable(defaultLevel),
    query = $bindable(''),
    hotkey = '/',
    fileName = 'logs'
  }: Props = $props();

  let bodyEl = $state<HTMLDivElement | null>(null);

  // ---- Filters: text, levels, time ----
  const parsed = $derived(parseLogQuery(query));
  let hidden = $state<LogLevel[]>([]);
  function toggleLevel(l: LogLevel, only: boolean): void {
    if (only) hidden = hidden.length === 3 && !hidden.includes(l) ? [] : LOG_LEVELS.filter((x) => x !== l);
    else hidden = hidden.includes(l) ? hidden.filter((x) => x !== l) : [...hidden, l];
  }
  const RANGES = [
    { minutes: 0, label: 'Any time' },
    { minutes: 5, label: 'Last 5 minutes' },
    { minutes: 15, label: 'Last 15 minutes' },
    { minutes: 60, label: 'Last hour' },
    { minutes: 360, label: 'Last 6 hours' },
    { minutes: 1440, label: 'Last 24 hours' }
  ];
  let minutes = $state(0);
  let slice = $state<[number, number] | null>(null);
  const timed = $derived(lines.some((l) => l.at !== undefined));
  const newest = $derived(lines.reduce((m, l) => Math.max(m, l.at ?? 0), 0));
  const rangeItems = $derived<MenuItem[]>(RANGES.map((r) => ({ label: r.label, checked: !slice && minutes === r.minutes, onSelect: () => ((minutes = r.minutes), (slice = null)) })));
  const clock = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const rangeLabel = $derived(slice ? `${clock(slice[0])} to ${clock(slice[1])}` : RANGES.find((r) => r.minutes === minutes)!.label);

  /** Everything but the level buttons, so their counts say what a click would bring. */
  const inText = $derived(lines.filter((l) => matchesLog(l, parsed)));
  const inTime = $derived(
    inText.filter((l) => {
      if (l.at === undefined) return !slice && !minutes;
      if (slice) return l.at >= slice[0] && l.at < slice[1];
      return !minutes || l.at >= newest - minutes * 60_000;
    })
  );
  const counts = $derived.by(() => {
    const c: Record<LogLevel, number> = { debug: 0, info: 0, warn: 0, error: 0 };
    for (const l of inTime) c[levelOf(l)] += 1;
    return c;
  });
  const floor = $derived(level === 'error' ? 3 : level === 'warn' ? 2 : 0);
  const visibleLines = $derived(inTime.filter((l) => !hidden.includes(levelOf(l)) && LOG_LEVELS.indexOf(levelOf(l)) >= floor));

  const bars = $derived(timed ? bucketLogs(inText.filter((l) => !hidden.includes(levelOf(l)) && (!minutes || (l.at ?? 0) >= newest - minutes * 60_000)), 72) : []);
  const barMax = $derived(Math.max(1, ...bars.map((b) => b.total)));

  const sources = $derived.by(() => {
    const m = new Map<string, number>();
    for (const l of lines) m.set(l.source ?? 'system', (m.get(l.source ?? 'system') ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  });
  function sourceState(name: string): 'only' | 'out' | undefined {
    const t = parsed.terms.find((x) => x.kind === 'source' && x.exact && x.value === name.toLowerCase());
    return t ? (t.not ? 'out' : 'only') : undefined;
  }
  const sourceTerms = $derived(parsed.terms.filter((t) => t.kind === 'source').length);
  const filtered = $derived(Boolean(query.trim() || hidden.length || minutes || slice || level !== 'all'));
  function reset(): void {
    query = '';
    hidden = [];
    minutes = 0;
    slice = null;
    level = 'all';
  }

  // ---- Taking lines along ----
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(logsToText(visibleLines));
      pushToast({ title: `${visibleLines.length} lines copied`, tone: 'success' });
    } catch {
      pushToast({ title: 'The browser did not allow copying', tone: 'danger' });
    }
  }
  function download(): void {
    const url = URL.createObjectURL(new Blob([logsToText(visibleLines)], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName}.log`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Lines that arrive after the first render flash once, so new output is noticed.
  let seen = 0;
  let freshFrom = $state(Infinity);
  $effect(() => {
    const len = lines.length;
    if (seen > 0 && len > seen) freshFrom = (lines[seen]?.id as number | undefined) ?? Infinity;
    seen = len;
  });

  let programmatic = false;
  let unseen = $state(0);
  $effect(() => {
    const len = visibleLines.length;
    if (!bodyEl || len === 0) return;
    if (follow) {
      programmatic = true;
      bodyEl.scrollTop = bodyEl.scrollHeight;
      unseen = 0;
    }
  });
  let lastLen = 0;
  $effect(() => {
    const len = visibleLines.length;
    if (!follow && len > lastLen && lastLen > 0) unseen += len - lastLen;
    lastLen = len;
  });

  // Scrolling up pauses Follow (like `tail -f` in a pager); reaching the end resumes it.
  function onScroll(): void {
    if (!bodyEl) return;
    if (programmatic) {
      programmatic = false;
      return;
    }
    const atEnd = bodyEl.scrollHeight - bodyEl.scrollTop - bodyEl.clientHeight < 8;
    if (follow && !atEnd) follow = false;
    else if (!follow && atEnd) follow = true;
  }

  function jumpToEnd(): void {
    follow = true;
    unseen = 0;
  }
</script>

<div class={['u-logs', wrap ? 'is-wrap' : '', height === 'fill' ? 'is-fill' : ''].filter(Boolean).join(' ')}>
  <div class="u-logs-bar">
    <div class="u-logs-filter">
      <Input icon="search" placeholder="Filter: words, -without, source:name" aria-label="Filter logs" {hotkey} bind:value={query} />
    </div>
    {#if sources.length > 1}
      <Popover label="Sources" width="280px">
        {#snippet trigger({ toggle, open, id })}
          <Button size="sm" variant="ghost" icon="filter" onclick={toggle} aria-expanded={open} aria-controls={id}>{sourceTerms ? `Sources: ${sourceTerms}` : 'Sources'}</Button>
        {/snippet}
        {#snippet children()}
          <ul class="u-logs-sources">
            {#each sources as [name, n] (name)}
              {@const st = sourceState(name)}
              <li data-state={st}>
                <button type="button" class="u-logs-source" aria-pressed={st === 'only'} onclick={() => (query = toggleLogTerm(query, 'source', name))}>
                  <span>{name}</span><span class="u-num">{n}</span>
                </button>
                <button type="button" class="u-logs-out" aria-pressed={st === 'out'} onclick={() => (query = toggleLogTerm(query, 'source', name, true))}>{st === 'out' ? 'Left out' : 'Leave out'}</button>
              </li>
            {/each}
          </ul>
        {/snippet}
      </Popover>
    {/if}
    {#if timed}
      <Dropdown items={rangeItems}>
        {#snippet trigger({ toggle })}
          <Button size="sm" variant="ghost" icon="clock" onclick={toggle}>{rangeLabel}</Button>
        {/snippet}
      </Dropdown>
    {/if}
    <div class="u-logs-view">
    <Switch label="Wrap" bind:checked={wrap} />
    <Switch label="Follow" bind:checked={follow} />
    <Button size="sm" variant="ghost" icon="copy" label="Copy these lines" disabled={!visibleLines.length} onclick={() => void copy()} />
    <Button size="sm" variant="ghost" icon="download" label="Download these lines" disabled={!visibleLines.length} onclick={download} />
    </div>
  </div>

  <div class="u-logs-sub">
    <div class="u-logs-levels" role="group" aria-label="Levels">
      {#each LOG_LEVELS as l (l)}
        <button
          type="button"
          class="u-logs-level is-{l}"
          aria-pressed={!hidden.includes(l)}
          title="Click to hide or show, double-click for only this level"
          onclick={() => toggleLevel(l, false)}
          ondblclick={() => toggleLevel(l, true)}
        >{l === 'warn' ? 'Warnings' : l === 'error' ? 'Errors' : l === 'info' ? 'Info' : 'Debug'} <span class="u-num">{counts[l]}</span></button>
      {/each}
    </div>
    <span class="u-logs-count" class:is-bad={Boolean(parsed.error)} aria-live="polite">
      {#if loading}Loading…{:else if parsed.error}{parsed.error}{:else}{filtered ? `${visibleLines.length} of ${lines.length} lines` : `${lines.length} lines`}{/if}
    </span>
    {#if filtered}<button type="button" class="u-link-btn" onclick={reset}>Clear filters</button>{/if}
  </div>

  {#if bars.length > 1 && lines.length > 1}
    <div class="u-logs-bars" role="group" aria-label="Lines over time">
      {#each bars as b (b.from)}
        <button
          type="button"
          tabindex={b.total ? 0 : -1}
          disabled={!b.total}
          aria-pressed={slice?.[0] === b.from}
          aria-label="{b.total} lines from {clock(b.from)}"
          title="{clock(b.from)}: {b.total} {b.total === 1 ? 'line' : 'lines'}{b.counts.error ? `, ${b.counts.error} errors` : ''}{b.counts.warn ? `, ${b.counts.warn} warnings` : ''}"
          class:is-dim={slice !== null && slice[0] !== b.from}
          onclick={() => ((slice = slice?.[0] === b.from ? null : [b.from, b.to]), (follow = slice === null))}
        >
          <i style:height="{(b.total / barMax) * 100}%">
            {#if b.counts.error}<b class="is-error" style:flex-grow={b.counts.error}></b>{/if}
            {#if b.counts.warn}<b class="is-warn" style:flex-grow={b.counts.warn}></b>{/if}
            {#if b.counts.info + b.counts.debug}<b style:flex-grow={b.counts.info + b.counts.debug}></b>{/if}
          </i>
        </button>
      {/each}
    </div>
  {/if}

  <div class="u-logs-wrap">
  <div bind:this={bodyEl} class="u-logs-body" style:height={height === 'fill' ? undefined : `${height}px`} onscroll={onScroll}>
    {#if loading}
      {#each Array(Math.max(8, Math.floor((height === 'fill' ? 520 : height) / 26))) as _, i}
        <div class="u-log is-skel" aria-hidden="true" style:--d="{Math.min(i, 16) * 25}ms">
          <span class="u-skel is-text" style:width="62px"></span>
          <span class="u-skel is-text" style:width="38px"></span>
          <span class="u-skel is-text" style:width="70px"></span>
          <span class="u-skel is-text" style:width="{28 + ((i * 37) % 50)}%"></span>
        </div>
      {/each}
    {:else if visibleLines.length === 0}
      <div class="u-logs-empty">
        {lines.length ? 'No line matches these filters.' : 'Nothing logged yet.'}
        {#if lines.length}<button type="button" class="u-link-btn" onclick={reset}>Clear filters</button>{/if}
      </div>
    {:else}
      {#each visibleLines as line, idx (line.id ?? idx)}
        {@const lvl = levelOf(line)}
        {@const src = line.source ?? 'system'}
        <div class={['u-log', `is-${lvl}`, typeof line.id === 'number' && line.id >= freshFrom && 'is-fresh'].filter(Boolean).join(' ')}>
          <span class="u-log-time" title={line.at ? new Date(line.at).toLocaleString('en-GB') : undefined}>{line.time}</span>
          <span class="u-log-level">{lvl.toUpperCase()}</span>
          <button type="button" class="u-log-src" title="Only {src} (Alt: leave it out)" onclick={(e) => (query = toggleLogTerm(query, 'source', src, e.altKey))}>{src}</button>
          <span class="u-log-msg">{#each markLog(line.msg, parsed) as p}{#if p.hit}<mark>{p.text}</mark>{:else}{p.text}{/if}{/each}</span>
        </div>
      {/each}
    {/if}
  </div>
  {#if !follow && unseen > 0}
    <button type="button" class="u-logs-jump" onclick={jumpToEnd}>
      {unseen} new {unseen === 1 ? 'line' : 'lines'} <Icon name="arrow-down" size={14} /> Jump to latest
    </button>
  {/if}
  </div>
</div>
