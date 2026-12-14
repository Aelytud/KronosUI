<script lang="ts">
  import type { LogLine } from '../platform/types.js';
  import Input from './Input.svelte';
  import Segmented from './Segmented.svelte';
  import Switch from './Switch.svelte';

  interface Props {
    lines: LogLine[];
    /** Height of the list in px, or 'fill' to take all the space the parent column leaves. */
    height?: number | 'fill';
    follow?: boolean;
    wrap?: boolean;
    defaultLevel?: 'all' | 'warn' | 'error';
    /** Bindable so a page can drive a histogram or URL from the same filter. */
    level?: 'all' | 'warn' | 'error';
    query?: string;
    hotkey?: string;
    /** Placeholder lines until the first lines arrive. */
    loading?: boolean;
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
    hotkey = '/'
  }: Props = $props();

  let bodyEl = $state<HTMLDivElement | null>(null);

  const visibleLines = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return lines.filter((line) => {
      const lvl = line.level ?? 'info';
      if (level === 'warn' && lvl !== 'warn' && lvl !== 'error') return false;
      if (level === 'error' && lvl !== 'error') return false;
      if (!q) return true;
      return (
        line.msg.toLowerCase().includes(q) ||
        (line.source?.toLowerCase().includes(q) ?? false)
      );
    });
  });

  // Split a message around the filter text so matches can be marked.
  function parts(msg: string, q: string): { text: string; hit: boolean }[] {
    const needle = q.trim().toLowerCase();
    if (!needle) return [{ text: msg, hit: false }];
    const out: { text: string; hit: boolean }[] = [];
    const lower = msg.toLowerCase();
    let at = 0;
    for (let i = lower.indexOf(needle); i !== -1; i = lower.indexOf(needle, at)) {
      if (i > at) out.push({ text: msg.slice(at, i), hit: false });
      out.push({ text: msg.slice(i, i + needle.length), hit: true });
      at = i + needle.length;
    }
    if (at < msg.length) out.push({ text: msg.slice(at), hit: false });
    return out;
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
      <Input icon="search" placeholder="Filter logs" {hotkey} bind:value={query} />
    </div>
    <Segmented
      items={[
        { value: 'all', label: 'All' },
        { value: 'warn', label: 'Warn+' },
        { value: 'error', label: 'Error' }
      ]}
      value={level}
      onchange={(v) => (level = v as 'all' | 'warn' | 'error')}
    />
    <span class="u-logs-count">{loading ? 'Loading…' : `${visibleLines.length} lines`}</span>
    <span class="u-spacer"></span>
    <Switch label="Wrap" bind:checked={wrap} />
    <Switch label="Follow" bind:checked={follow} />
  </div>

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
      <div class="u-logs-empty">No matching log lines.</div>
    {:else}
      {#each visibleLines as line, idx (line.id ?? idx)}
        {@const lvl = line.level ?? 'info'}
        <div class={['u-log', `is-${lvl}`, typeof line.id === 'number' && line.id >= freshFrom && 'is-fresh'].filter(Boolean).join(' ')}>
          <span class="u-log-time">{line.time}</span>
          <span class="u-log-level">{lvl.toUpperCase()}</span>
          <span class="u-log-src">{line.source ?? 'system'}</span>
          <span class="u-log-msg">{#each parts(line.msg, query) as p}{#if p.hit}<mark>{p.text}</mark>{:else}{p.text}{/if}{/each}</span>
        </div>
      {/each}
    {/if}
  </div>
  {#if !follow && unseen > 0}
    <button type="button" class="u-logs-jump" onclick={jumpToEnd}>
      {unseen} new {unseen === 1 ? 'line' : 'lines'} · Jump to latest
    </button>
  {/if}
  </div>
</div>
