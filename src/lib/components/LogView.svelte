<script lang="ts">
  import type { LogLine } from '../platform/types.js';
  import Input from './Input.svelte';
  import Segmented from './Segmented.svelte';
  import Switch from './Switch.svelte';

  interface Props {
    lines: LogLine[];
    height?: number;
    follow?: boolean;
    wrap?: boolean;
    defaultLevel?: 'all' | 'warn' | 'error';
    hotkey?: string;
  }

  let {
    lines,
    height = 360,
    follow = $bindable(true),
    wrap = $bindable(false),
    defaultLevel = 'all',
    hotkey = '/'
  }: Props = $props();

  let levelOverride = $state<'all' | 'warn' | 'error' | null>(null);
  const level = $derived(levelOverride ?? defaultLevel);
  let filter = $state('');
  let bodyEl = $state<HTMLDivElement | null>(null);

  const visibleLines = $derived.by(() => {
    const q = filter.trim().toLowerCase();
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

  $effect(() => {
    const len = visibleLines.length;
    if (follow && bodyEl && len > 0) {
      bodyEl.scrollTop = bodyEl.scrollHeight;
    }
  });
</script>

<div class={['u-logs', wrap ? 'is-wrap' : ''].filter(Boolean).join(' ')}>
  <div class="u-logs-bar">
    <div class="u-logs-filter">
      <Input icon="search" placeholder="Filter logs" {hotkey} bind:value={filter} />
    </div>
    <Segmented
      items={[
        { value: 'all', label: 'All' },
        { value: 'warn', label: 'Warn+' },
        { value: 'error', label: 'Error' }
      ]}
      value={level}
      onchange={(v) => (levelOverride = v as 'all' | 'warn' | 'error')}
    />
    <span class="u-logs-count">{visibleLines.length} lines</span>
    <span class="u-spacer"></span>
    <Switch label="Wrap" bind:checked={wrap} />
    <Switch label="Follow" bind:checked={follow} />
  </div>

  <div bind:this={bodyEl} class="u-logs-body" style:height="{height}px">
    {#if visibleLines.length === 0}
      <div class="u-logs-empty">No matching log lines.</div>
    {:else}
      {#each visibleLines as line, idx (line.id ?? idx)}
        {@const lvl = line.level ?? 'info'}
        <div class={['u-log', `is-${lvl}`].join(' ')}>
          <span class="u-log-time">{line.time}</span>
          <span class="u-log-level">{lvl.toUpperCase()}</span>
          <span class="u-log-src">{line.source ?? 'system'}</span>
          <span class="u-log-msg">{line.msg}</span>
        </div>
      {/each}
    {/if}
  </div>
</div>
