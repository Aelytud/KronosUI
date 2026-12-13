<script lang="ts" module>
  export interface FileEntry {
    name: string;
    dir?: boolean;
    /** Bytes; ignored for folders. */
    size?: number;
    /** ISO time or epoch ms. */
    modified?: string | number;
    /** e.g. "-rw-r--r--"; shown in mono when set. */
    mode?: string;
  }

  export function formatBytes(n: number): string {
    if (n < 1024) return `${n} B`;
    const u = ['KB', 'MB', 'GB', 'TB'];
    let v = n / 1024;
    let i = 0;
    while (v >= 1024 && i < u.length - 1) {
      v /= 1024;
      i++;
    }
    return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${u[i]}`;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { MenuItem, RailIconName } from '../platform/types.js';
  import Dropdown from './Dropdown.svelte';
  import Icon from './Icon.svelte';

  /**
   * Files on a server: a path you can click back through, folders first,
   * sortable columns, multi-select with shift, keyboard navigation, and
   * drop-to-upload. The page owns the data; this draws it and reports what
   * the user asked for.
   */
  interface Props {
    /** Current folder, "/" separated: "/plugins/worldedit". */
    path: string;
    entries: FileEntry[];
    onnavigate: (path: string) => void;
    /** A file was opened (double-click or Enter). */
    onopen?: (entry: FileEntry, path: string) => void;
    /** Menu for one row: rename, download, delete… */
    menu?: (entry: FileEntry) => MenuItem[];
    /** Files dropped onto the list. */
    onupload?: (files: File[]) => void;
    /** Selected names in the current folder. */
    selected?: string[];
    /** Shown above the list when something is selected; gets the names. */
    bulk?: Snippet<[string[]]>;
    /** Right side of the path bar, e.g. New file / Upload buttons. */
    toolbar?: Snippet;
    loading?: boolean;
    /** Name shown for "/". */
    rootLabel?: string;
    class?: string;
  }

  let {
    path,
    entries,
    onnavigate,
    onopen,
    menu,
    onupload,
    selected = $bindable([]),
    bulk,
    toolbar,
    loading = false,
    rootLabel = 'home',
    class: className = ''
  }: Props = $props();

  type Key = 'name' | 'size' | 'modified';
  let sortKey = $state<Key>('name');
  let sortDir = $state<1 | -1>(1);
  let cursor = $state(-1);
  let anchor = -1;
  let over = $state(false);
  let listEl = $state<HTMLDivElement | null>(null);

  const crumbs = $derived.by(() => {
    const parts = path.split('/').filter(Boolean);
    return [{ label: rootLabel, path: '/' }, ...parts.map((p, i) => ({ label: p, path: '/' + parts.slice(0, i + 1).join('/') }))];
  });
  const time = (m: FileEntry['modified']) => (m === undefined ? 0 : typeof m === 'number' ? m : Date.parse(m));
  const rows = $derived(
    entries.slice().sort((a, b) => {
      if (!!a.dir !== !!b.dir) return a.dir ? -1 : 1;
      const v =
        sortKey === 'name'
          ? a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
          : sortKey === 'size'
            ? (a.size ?? 0) - (b.size ?? 0)
            : time(a.modified) - time(b.modified);
      return v * sortDir;
    })
  );
  const allOn = $derived(rows.length > 0 && rows.every((r) => selected.includes(r.name)));

  // Reset cursor and selection when the folder changes.
  let lastPath = '';
  $effect(() => {
    if (path !== lastPath) {
      lastPath = path;
      cursor = -1;
      anchor = -1;
      selected = [];
    }
  });

  const join = (name: string) => (path.endsWith('/') ? path : path + '/') + name;
  function open(e: FileEntry): void {
    if (e.dir) onnavigate(join(e.name));
    else onopen?.(e, join(e.name));
  }
  function up(): void {
    if (crumbs.length > 1) onnavigate(crumbs.at(-2)!.path);
  }
  function sortBy(k: Key): void {
    if (sortKey === k) sortDir = sortDir === 1 ? -1 : 1;
    else {
      sortKey = k;
      sortDir = k === 'name' ? 1 : -1;
    }
  }
  function pick(i: number, ev: MouseEvent | KeyboardEvent): void {
    const name = rows[i]!.name;
    if (ev.shiftKey && anchor >= 0) {
      const [a, b] = anchor < i ? [anchor, i] : [i, anchor];
      const range = rows.slice(a, b + 1).map((r) => r.name);
      selected = [...new Set([...selected, ...range])];
    } else if (ev.ctrlKey || ev.metaKey) {
      selected = selected.includes(name) ? selected.filter((s) => s !== name) : [...selected, name];
      anchor = i;
    } else {
      selected = [name];
      anchor = i;
    }
    cursor = i;
  }
  function toggle(name: string, on: boolean): void {
    selected = on ? [...selected, name] : selected.filter((s) => s !== name);
  }
  function onKey(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.max(0, Math.min(rows.length - 1, cursor + (e.key === 'ArrowDown' ? 1 : -1)));
      if (e.shiftKey) pick(next, e);
      else cursor = next;
      listEl?.querySelectorAll<HTMLElement>('.u-fb-row')[next]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && rows[cursor]) {
      e.preventDefault();
      open(rows[cursor]!);
    } else if (e.key === ' ' && rows[cursor]) {
      e.preventDefault();
      toggle(rows[cursor]!.name, !selected.includes(rows[cursor]!.name));
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      up();
    } else if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      selected = rows.map((r) => r.name);
    } else if (e.key === 'Escape' && selected.length) {
      selected = [];
    }
  }

  const ICONS: Record<string, RailIconName> = {
    jar: 'box', zip: 'archive', gz: 'archive', tar: 'archive', '7z': 'archive',
    png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', svg: 'image',
    json: 'code', yml: 'code', yaml: 'code', toml: 'code', js: 'code', ts: 'code', py: 'code', sh: 'terminal', properties: 'sliders', cfg: 'sliders', conf: 'sliders', ini: 'sliders',
    log: 'logs', txt: 'file-text', md: 'file-text', mp3: 'music', ogg: 'music', db: 'database', sqlite: 'database'
  };
  const EXT_KIND: Record<string, string> = {
    jar: 'pkg', zip: 'arc', gz: 'arc', tgz: 'arc', tar: 'arc', '7z': 'arc',
    png: 'img', jpg: 'img', jpeg: 'img', gif: 'img', webp: 'img', svg: 'img',
    json: 'cfg', yml: 'cfg', yaml: 'cfg', toml: 'cfg', properties: 'cfg', cfg: 'cfg', conf: 'cfg', ini: 'cfg',
    js: 'code', ts: 'code', py: 'script', sh: 'script',
    log: 'log', txt: 'log', md: 'log', db: 'db', sqlite: 'db'
  };
  const kindOf = (e: FileEntry): string =>
    e.dir ? 'dir' : (EXT_KIND[e.name.split('.').pop()?.toLowerCase() ?? ''] ?? 'file');
  const iconOf = (e: FileEntry): RailIconName => (e.dir ? 'folder' : (ICONS[e.name.split('.').pop()!.toLowerCase()] ?? 'file'));
  const when = (m: FileEntry['modified']) => {
    if (m === undefined) return '';
    const d = new Date(typeof m === 'number' ? m : Date.parse(m));
    const s = (Date.now() - d.getTime()) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  };
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class={['u-fb', over && 'is-over', className].filter(Boolean).join(' ')}
  ondragover={(e) => {
    if (!onupload || !e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    over = true;
  }}
  ondragleave={(e) => {
    if (!(e.currentTarget as Element).contains(e.relatedTarget as Node)) over = false;
  }}
  ondrop={(e) => {
    if (!onupload) return;
    e.preventDefault();
    over = false;
    const files = [...(e.dataTransfer?.files ?? [])];
    if (files.length) onupload(files);
  }}
>
  <div class="u-fb-bar">
    <nav class="u-fb-path" aria-label="Path">
      {#each crumbs as c, i (c.path)}
        {#if i > 0}<span class="u-fb-sep" aria-hidden="true">/</span>{/if}
        {#if i < crumbs.length - 1}
          <button type="button" onclick={() => onnavigate(c.path)}>{c.label}</button>
        {:else}
          <span aria-current="page">{c.label}</span>
        {/if}
      {/each}
    </nav>
    {#if toolbar}<div class="u-fb-tools">{@render toolbar()}</div>{/if}
  </div>

  {#if bulk && selected.length}
    <div class="u-fb-bulk">
      <span>{selected.length} selected</span>
      <span class="u-fb-spacer"></span>
      {@render bulk(selected)}
      <button type="button" class="u-fb-clear" onclick={() => (selected = [])} aria-label="Clear selection"><Icon name="x" size={14} /></button>
    </div>
  {/if}

  <div class="u-fb-head" role="row">
    <span class="u-fb-check">
      <input
        type="checkbox"
        aria-label="Select all"
        checked={allOn}
        indeterminate={selected.length > 0 && !allOn}
        onchange={(e) => (selected = (e.currentTarget as HTMLInputElement).checked ? rows.map((r) => r.name) : [])}
      />
    </span>
    {#each [['name', 'Name'], ['size', 'Size'], ['modified', 'Modified']] as [k, label] (k)}
      <button type="button" class={['u-fb-sort', `is-${k}`, sortKey === k && 'is-active'].filter(Boolean).join(' ')} onclick={() => sortBy(k as Key)}>
        {label}
        {#if sortKey === k}<Icon name={sortDir === 1 ? 'arrow-up' : 'arrow-down'} size={12} />{/if}
      </button>
    {/each}
    <span></span>
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="u-fb-list" bind:this={listEl} tabindex="0" role="grid" aria-label="Files" aria-multiselectable="true" onkeydown={onKey}>
    {#if loading}
      {#each Array(6) as _, i (i)}
        <div class="u-fb-row is-skel">
          <span></span>
          <span class="u-fb-name"><span class="u-skel" style:width="16px" style:height="16px"></span><span class="u-skel is-text" style:width="{[38, 52, 30, 44, 26, 48][i]}%"></span></span>
          <span class="u-skel is-text" style:width="48px"></span>
          <span class="u-skel is-text" style:width="64px"></span>
          <span></span>
        </div>
      {/each}
    {:else}
      {#if crumbs.length > 1}
        <button type="button" class="u-fb-row is-up" ondblclick={up} onclick={up}>
          <span></span>
          <span class="u-fb-name"><Icon name="arrow-left" size={16} /> <span>Parent folder</span></span>
          <span></span><span></span><span></span>
        </button>
      {/if}
      {#each rows as e, i (e.name)}
        {@const on = selected.includes(e.name)}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <div
          class={['u-fb-row', on && 'is-selected', cursor === i && 'is-cursor', e.dir ? 'is-dir' : `is-${kindOf(e)}`].filter(Boolean).join(' ')}
          role="row"
          aria-selected={on}
          tabindex="-1"
          onclick={(ev) => pick(i, ev)}
          ondblclick={() => open(e)}
        >
          <span class="u-fb-check">
            <input type="checkbox" aria-label="Select {e.name}" checked={on} onclick={(ev) => ev.stopPropagation()} onchange={(ev) => toggle(e.name, (ev.currentTarget as HTMLInputElement).checked)} />
          </span>
          <span class="u-fb-name">
            <Icon name={iconOf(e)} size={16} />
            {#if e.dir || onopen}
              <button type="button" class="u-fb-link" onclick={(ev) => { ev.stopPropagation(); open(e); }}>{e.name}</button>
            {:else}
              <span>{e.name}</span>
            {/if}
            {#if e.mode}<span class="u-fb-mode">{e.mode}</span>{/if}
          </span>
          <span class="u-fb-size">{e.dir ? '' : e.size !== undefined ? formatBytes(e.size) : ''}</span>
          <span class="u-fb-time">{when(e.modified)}</span>
          <span class="u-fb-menu">
            {#if menu}
              <Dropdown items={menu(e)} align="end">
                {#snippet trigger({ toggle: t })}
                  <button type="button" class="u-fb-more" aria-label="Actions for {e.name}" onclick={(ev) => { ev.stopPropagation(); t(); }}>
                    <Icon name="more-horizontal" size={16} />
                  </button>
                {/snippet}
              </Dropdown>
            {/if}
          </span>
        </div>
      {/each}
      {#if rows.length === 0}
        <div class="u-fb-empty">
          <Icon name="folder-open" size={20} />
          <span>This folder is empty{onupload ? '. Drop files here to upload.' : '.'}</span>
        </div>
      {/if}
    {/if}
  </div>

  {#if over}
    <div class="u-fb-drop" aria-hidden="true"><Icon name="upload" size={20} /> Drop to upload to {crumbs.at(-1)!.label}</div>
  {/if}
</div>
