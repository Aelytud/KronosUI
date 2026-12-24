<script lang="ts" module>
  /** One run of text with the SGR styles that applied to it. */
  export interface AnsiSpan {
    text: string;
    fg?: number;
    bg?: number;
    bold?: boolean;
    dim?: boolean;
    italic?: boolean;
    underline?: boolean;
  }

  /**
   * Parses the SGR subset servers actually print: 16 colours, bright
   * variants, 256-colour (mapped to the nearest of 16) and bold, dim, italic,
   * underline and reset. Other escapes are dropped instead of shown raw.
   */
  export function parseAnsi(line: string): AnsiSpan[] {
    const out: AnsiSpan[] = [];
    let cur: Omit<AnsiSpan, 'text'> = {};
    const re = /\x1b\[([0-9;]*)([A-Za-z])/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      if (m.index > last) out.push({ ...cur, text: line.slice(last, m.index) });
      last = re.lastIndex;
      if (m[2] !== 'm') continue;
      const codes = (m[1] || '0').split(';').map(Number);
      for (let i = 0; i < codes.length; i++) {
        const c = codes[i]!;
        if (c === 0) cur = {};
        else if (c === 1) cur.bold = true;
        else if (c === 2) cur.dim = true;
        else if (c === 3) cur.italic = true;
        else if (c === 4) cur.underline = true;
        else if (c === 22) cur.bold = cur.dim = false;
        else if (c === 23) cur.italic = false;
        else if (c === 24) cur.underline = false;
        else if (c >= 30 && c <= 37) cur.fg = c - 30;
        else if (c >= 90 && c <= 97) cur.fg = c - 90 + 8;
        else if (c === 39) cur.fg = undefined;
        else if (c >= 40 && c <= 47) cur.bg = c - 40;
        else if (c >= 100 && c <= 107) cur.bg = c - 100 + 8;
        else if (c === 49) cur.bg = undefined;
        else if ((c === 38 || c === 48) && codes[i + 1] === 5) {
          const n = codes[i + 2] ?? 0;
          let v = n;
          if (n >= 232) v = n < 244 ? 8 : 7;
          else if (n >= 16) {
            // 6x6x6 cube: nearest of the 8 hues, bright when any channel is high.
            const r = Math.floor((n - 16) / 36), g = Math.floor((n - 16) / 6) % 6, b = (n - 16) % 6;
            v = (r > 2 ? 1 : 0) | (g > 2 ? 2 : 0) | (b > 2 ? 4 : 0);
            if (Math.max(r, g, b) > 4) v += 8;
          }
          if (c === 38) cur.fg = v;
          else cur.bg = v;
          i += 2;
        } else if ((c === 38 || c === 48) && codes[i + 1] === 2) i += 4;
      }
    }
    if (last < line.length) out.push({ ...cur, text: line.slice(last) });
    return out;
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import { matchesLog, parseLogQuery, type LogLevel } from '../platform/logs.js';

  /**
   * A server console: output with ANSI colours, a prompt with history (↑ ↓),
   * and scroll that follows new lines until the reader scrolls up. Built for
   * game-server panels, container exec and host shells.
   */
  interface Props {
    /** Output lines; may contain ANSI escapes. Append to stream. */
    lines: string[];
    /** Called with the command; omit for a read-only console. */
    onsubmit?: (command: string) => void;
    /** Text before the input, e.g. "container@pterodactyl~". */
    prompt?: string;
    placeholder?: string;
    /** Keep at most this many lines in the DOM. */
    limit?: number;
    height?: number | string;
    /** Disables the input, e.g. while the server is offline. */
    disabled?: boolean;
    /** Shown in the input when disabled. */
    disabledText?: string;
    /** Earlier commands, newest last; ↑ walks back through them. */
    history?: string[];
    /** A filter, a level switch and a download above the output. */
    toolbar?: boolean;
    /** Name of the downloaded file, without the ending. */
    fileName?: string;
    class?: string;
  }

  let {
    lines,
    onsubmit,
    prompt = '$',
    placeholder = 'Type a command',
    limit = 2000,
    height = 420,
    disabled = false,
    disabledText = 'Console is not connected',
    history = $bindable([]),
    toolbar = false,
    fileName = 'console',
    class: className = ''
  }: Props = $props();

  let body = $state<HTMLDivElement | null>(null);
  let input = $state<HTMLInputElement | null>(null);
  let value = $state('');
  let follow = $state(true);
  let unseen = $state(0);
  let hIndex = $state(-1);
  let draft = '';

  // ---- Filter ----
  let query = $state('');
  let level = $state<'all' | 'warn' | 'error'>('all');
  const plain = (line: string) => line.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
  /** Consoles print the level as a word; stack trace lines belong to the error above them. */
  function levelIn(text: string, before: LogLevel): LogLevel {
    if (/^\s+at |^Caused by:|^\s*\.\.\. \d+ more/.test(text)) return before;
    if (/\b(error|fatal|severe|critical|panic)\b|exception/i.test(text)) return 'error';
    return /\bwarn(ing)?\b/i.test(text) ? 'warn' : 'info';
  }
  const search = $derived(parseLogQuery(query));
  const filtering = $derived(toolbar && (search.terms.length > 0 || level !== 'all'));
  const filtered = $derived.by(() => {
    if (!filtering) return lines;
    let last: LogLevel = 'info';
    return lines.filter((line) => {
      const msg = plain(line);
      last = levelIn(msg, last);
      if (level === 'error' ? last !== 'error' : level === 'warn' && last === 'info') return false;
      return matchesLog({ id: 0, time: '', msg, level: last }, search);
    });
  });
  function download(): void {
    const url = URL.createObjectURL(new Blob([filtered.map(plain).join('\n') + '\n'], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.log`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const visible = $derived(filtered.length > limit ? filtered.slice(-limit) : filtered);
  const parsed = $derived(visible.map(parseAnsi));

  let seen = 0;
  $effect(() => {
    const n = lines.length;
    if (follow) {
      seen = n;
      void tick().then(() => body && (body.scrollTop = body.scrollHeight));
    } else {
      unseen = Math.max(0, n - seen);
    }
  });

  function onScroll(): void {
    if (!body) return;
    const atEnd = body.scrollHeight - body.scrollTop - body.clientHeight < 24;
    if (atEnd !== follow) {
      follow = atEnd;
      if (atEnd) {
        unseen = 0;
        seen = lines.length;
      }
    }
  }
  function jump(): void {
    follow = true;
    unseen = 0;
    seen = lines.length;
    body?.scrollTo({ top: body.scrollHeight, behavior: 'smooth' });
  }

  function submit(): void {
    const cmd = value.trim();
    if (!cmd || disabled) return;
    onsubmit?.(cmd);
    if (history.at(-1) !== cmd) history = [...history, cmd].slice(-100);
    value = '';
    hIndex = -1;
    jump();
  }
  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    } else if (e.key === 'ArrowUp' && history.length) {
      e.preventDefault();
      if (hIndex === -1) draft = value;
      hIndex = Math.min(history.length - 1, hIndex + 1);
      value = history[history.length - 1 - hIndex]!;
    } else if (e.key === 'ArrowDown' && hIndex >= 0) {
      e.preventDefault();
      hIndex -= 1;
      value = hIndex === -1 ? draft : history[history.length - 1 - hIndex]!;
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      body?.scrollTo({ top: body.scrollHeight });
    }
  }

  function style(s: AnsiSpan): string {
    let css = '';
    if (s.fg !== undefined) css += `color:var(--term-${s.fg});`;
    if (s.bg !== undefined) css += `background:var(--term-${s.bg});`;
    return css;
  }
</script>

<div class={['u-term', disabled ? 'is-disabled' : '', className].filter(Boolean).join(' ')}>
  {#if toolbar}
    <div class="u-term-bar">
      <Icon name="search" size={14} />
      <input type="search" bind:value={query} placeholder="Filter: words, -without, /pattern/" aria-label="Filter the output" autocomplete="off" spellcheck="false" />
      {#if filtering}<span class="u-term-count">{filtered.length} of {lines.length}</span>{/if}
      <div role="group" aria-label="Level">
        {#each [['all', 'All'], ['warn', 'Warnings'], ['error', 'Errors']] as const as [id, label] (id)}
          <button type="button" aria-pressed={level === id} onclick={() => (level = id)}>{label}</button>
        {/each}
      </div>
      <button type="button" onclick={download} disabled={!filtered.length} aria-label="Download" title="Download"><Icon name="download" size={14} /></button>
    </div>
    {#if search.error}<p class="u-term-note" role="alert">{search.error}</p>{/if}
  {/if}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <div
    class="u-term-body"
    bind:this={body}
    onscroll={onScroll}
    style:height={typeof height === 'number' ? `${height}px` : height}
    role="log"
    aria-live="polite"
    onclick={() => {
      if (!window.getSelection()?.toString()) input?.focus();
    }}
  >
    {#each parsed as spans, i (filtered.length - visible.length + i)}
      <div class="u-term-line">{#each spans as s, j (j)}<span
            class={[s.bold && 'is-b', s.dim && 'is-d', s.italic && 'is-i', s.underline && 'is-u'].filter(Boolean).join(' ') || undefined}
            style={style(s) || undefined}>{s.text}</span
          >{/each}{#if spans.length === 0}&#8203;{/if}</div>
    {:else}
      {#if filtering}<div class="u-term-line u-term-none">No line matches.</div>{/if}
    {/each}
  </div>

  {#if !follow}
    <button type="button" class="u-term-jump" onclick={jump}>
      <Icon name="arrow-down" size={14} />
      {unseen ? `${unseen} new ${unseen === 1 ? 'line' : 'lines'}` : 'Back to the end'}
    </button>
  {/if}

  {#if onsubmit}
    <label class="u-term-input">
      <span class="u-term-prompt">{prompt}</span>
      <input
        bind:this={input}
        bind:value
        onkeydown={onKey}
        {disabled}
        placeholder={disabled ? disabledText : placeholder}
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        aria-label="Command"
      />
      <span class="u-term-hint">{history.length ? '↑ history' : ''}</span>
    </label>
  {/if}
</div>
