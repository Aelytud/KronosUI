<script lang="ts">
  /**
   * A plain-text code editor for config files (YAML, JSON, .properties, shell): line
   * numbers, light syntax colouring, Tab indents, Ctrl/⌘+S saves. No external editor engine,
   * so it stays small and works under a strict CSP.
   */
  interface Props {
    value?: string;
    language?: 'yaml' | 'json' | 'ini' | 'shell' | 'text';
    label?: string;
    readonly?: boolean;
    /** Height of the editor; it scrolls inside. */
    height?: string;
    /** Line numbers to mark (errors from validation). */
    errorLines?: number[];
    tabSize?: number;
    onsave?: (value: string) => void;
    onchange?: (value: string) => void;
    class?: string;
  }

  let {
    value = $bindable(''),
    language = 'text',
    label = 'Editor',
    readonly = false,
    height = '420px',
    errorLines = [],
    tabSize = 2,
    onsave,
    onchange,
    class: className = ''
  }: Props = $props();

  let ta = $state<HTMLTextAreaElement | null>(null);
  let scrollTop = $state(0);
  let scrollLeft = $state(0);

  const lines = $derived(value.split('\n'));
  const errors = $derived(new Set(errorLines));

  function esc(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  const KEY_RE: Record<string, RegExp | null> = {
    yaml: /^(\s*-?\s*)([^\s:#'"-][^:#]*?|"[^"]*"|'[^']*')(:)(?=\s|$)/,
    ini: /^(\s*)([^=\s;#[]+)(\s*=)/,
    shell: /^(\s*(?:export\s+)?)([A-Za-z_]\w*)(=)/,
    json: null
  };

  /** A small tokeniser: keys, strings, numbers, booleans and comments. */
  function highlight(line: string): string {
    if (language === 'text') return esc(line);
    if (language === 'ini' && /^\s*\[.*\]\s*$/.test(line)) return `<span class="t-key">${esc(line)}</span>`;
    let out = '';
    let i = 0;
    const keyRe = KEY_RE[language];
    const m = keyRe?.exec(line);
    if (m) {
      out += `${esc(m[1] ?? '')}<span class="t-key">${esc(m[2] ?? '')}</span>${esc(m[3] ?? '')}`;
      i = m[0].length;
    }
    const boundary = (k: number) => k === 0 || /[\s:,=[{(-]/.test(line[k - 1] ?? '');
    while (i < line.length) {
      const ch = line[i] ?? '';
      const rest = line.slice(i);
      if (language !== 'json' && (ch === '#' || (language === 'ini' && ch === ';')) && (i === 0 || /\s/.test(line[i - 1] ?? ''))) {
        out += `<span class="t-com">${esc(rest)}</span>`;
        break;
      }
      if (ch === '"' || ch === "'") {
        let j = i + 1;
        while (j < line.length && line[j] !== ch) j += line[j] === '\\' ? 2 : 1;
        const str = line.slice(i, j + 1);
        const isKey = language === 'json' && /^\s*:/.test(line.slice(j + 1));
        out += `<span class="${isKey ? 't-key' : 't-str'}">${esc(str)}</span>`;
        i = j + 1;
        continue;
      }
      const num = boundary(i) ? /^-?\d+(?:\.\d+)?(?![\w.])/.exec(rest) : null;
      if (num) {
        out += `<span class="t-num">${num[0]}</span>`;
        i += num[0].length;
        continue;
      }
      const word = boundary(i) ? /^(?:true|false|null|yes|no|on|off)(?!\w)/.exec(rest) : null;
      if (word) {
        out += `<span class="t-bool">${word[0]}</span>`;
        i += word[0].length;
        continue;
      }
      out += esc(ch);
      i++;
    }
    return out;
  }

  function set(v: string, selStart: number, selEnd = selStart): void {
    value = v;
    onchange?.(v);
    queueMicrotask(() => ta?.setSelectionRange(selStart, selEnd));
  }

  function onKey(e: KeyboardEvent): void {
    if (!ta) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onsave?.(value);
      return;
    }
    if (readonly) return;
    const { selectionStart: a, selectionEnd: b } = ta;
    const pad = ' '.repeat(tabSize);
    if (e.key === 'Tab') {
      e.preventDefault();
      const lineStart = value.lastIndexOf('\n', a - 1) + 1;
      if (a === b && !e.shiftKey) {
        set(value.slice(0, a) + pad + value.slice(b), a + tabSize);
        return;
      }
      // Indent or outdent every selected line.
      const block = value.slice(lineStart, b);
      const changed = e.shiftKey ? block.replace(new RegExp(`^ {1,${tabSize}}`, 'gm'), '') : block.replace(/^/gm, pad);
      set(value.slice(0, lineStart) + changed + value.slice(b), lineStart, lineStart + changed.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const lineStart = value.lastIndexOf('\n', a - 1) + 1;
      const indent = /^\s*/.exec(value.slice(lineStart, a))?.[0] ?? '';
      const extra = /[:{[]\s*$/.test(value.slice(lineStart, a)) ? pad : '';
      const ins = `\n${indent}${extra}`;
      set(value.slice(0, a) + ins + value.slice(b), a + ins.length);
    }
  }
</script>

<div class={['u-code-editor', readonly ? 'is-readonly' : '', className].filter(Boolean).join(' ')} style:--ce-h={height} style:--ce-tab={tabSize}>
  <div class="u-ce-gutter" aria-hidden="true" style:transform={`translateY(${-scrollTop}px)`}>
    {#each lines as _, i (i)}
      <div class={['u-ce-ln', errors.has(i + 1) ? 'is-error' : ''].filter(Boolean).join(' ')}>{i + 1}</div>
    {/each}
  </div>
  <div class="u-ce-main">
    <pre class="u-ce-hl" aria-hidden="true" style:transform={`translate(${-scrollLeft}px, ${-scrollTop}px)`}>{#each lines as line, i (i)}<div class={['u-ce-line', errors.has(i + 1) ? 'is-error' : ''].filter(Boolean).join(' ')}>{@html highlight(line) || ' '}</div>{/each}</pre>
    <textarea
      bind:this={ta}
      class="u-ce-input"
      aria-label={label}
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      wrap="off"
      {readonly}
      bind:value
      oninput={() => onchange?.(value)}
      onkeydown={onKey}
      onscroll={(e) => {
        scrollTop = (e.currentTarget as HTMLTextAreaElement).scrollTop;
        scrollLeft = (e.currentTarget as HTMLTextAreaElement).scrollLeft;
      }}
    ></textarea>
  </div>
</div>
