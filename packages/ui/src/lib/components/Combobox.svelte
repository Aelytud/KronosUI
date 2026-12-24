<script lang="ts" module>
  export interface ComboOption {
    value: string;
    label: string;
    /** Second line: a path, an id, a short description. */
    hint?: string;
    group?: string;
    disabled?: boolean;
    /** Shows a picture in front: a person (Gravatar of the address) or a group. */
    person?: { kind: 'user' | 'group'; email?: string };
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import Person from './Person.svelte';

  /**
   * A text field with a filtered list: pick one of many (entities, images, nodes) by typing.
   * WAI-ARIA combobox pattern: arrows move, Enter picks, Escape closes.
   */
  interface Props {
    options: ComboOption[];
    value?: string | null;
    label?: string;
    placeholder?: string;
    hint?: string;
    error?: string;
    disabled?: boolean;
    /** Allow a value that is not in the list (free text). */
    allowCustom?: boolean;
    emptyText?: string;
    onchange?: (value: string | null) => void;
    class?: string;
  }

  let {
    options,
    value = $bindable(null),
    label,
    placeholder = 'Search…',
    hint,
    error,
    disabled = false,
    allowCustom = false,
    emptyText = 'No matches',
    onchange,
    class: className = ''
  }: Props = $props();

  const uid = $props.id();
  const inputId = `${uid}-in`;
  const listId = `${uid}-list`;
  let rootEl = $state<HTMLDivElement | null>(null);
  let open = $state(false);
  let query = $state('');
  let active = $state(0);
  let typing = $state(false);

  const selected = $derived(options.find((o) => o.value === value) ?? null);
  const shown = $derived(typing ? query : (selected?.label ?? value ?? ''));

  const filtered = $derived.by(() => {
    const q = typing ? query.trim().toLowerCase() : '';
    const list = q
      ? options.filter((o) => o.label.toLowerCase().includes(q) || (o.hint ?? '').toLowerCase().includes(q) || o.value.toLowerCase().includes(q))
      : options;
    return list.slice(0, 200);
  });
  const customRow = $derived(allowCustom && typing && query.trim() !== '' && !options.some((o) => o.label === query.trim()));
  const total = $derived(filtered.length + (customRow ? 1 : 0));

  function commit(v: string | null): void {
    value = v;
    onchange?.(v);
    typing = false;
    query = '';
    open = false;
  }

  function onInput(e: Event): void {
    query = (e.currentTarget as HTMLInputElement).value;
    typing = true;
    open = true;
    active = 0;
  }

  async function onKey(e: KeyboardEvent): Promise<void> {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) open = true;
      else active = Math.min(total - 1, active + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      active = Math.max(0, active - 1);
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (customRow && active === filtered.length) commit(query.trim());
      else {
        const o = filtered[active];
        if (o && !o.disabled) commit(o.value);
      }
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        open = false;
        typing = false;
      }
    } else return;
    await tick();
    rootEl?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  $effect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootEl && e.target instanceof Node && !rootEl.contains(e.target)) {
        open = false;
        typing = false;
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  });
</script>

<div class={['u-field', className].filter(Boolean).join(' ')}>
  {#if label}<label class="u-field-label" for={inputId}>{label}</label>{/if}
  <div bind:this={rootEl} class={['u-dropdown is-attached u-combo', open ? 'is-open' : ''].filter(Boolean).join(' ')}>
    <div class={['u-input', error ? 'is-error' : '', disabled ? 'is-disabled' : ''].filter(Boolean).join(' ')}>
      <Icon name="search" />
      <input
        id={inputId}
        class="u-input-el"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && total > 0 ? `${uid}-o${active}` : undefined}
        autocomplete="off"
        {placeholder}
        {disabled}
        value={shown}
        oninput={onInput}
        onfocus={() => (open = true)}
        onkeydown={(e) => void onKey(e)}
      />
      {#if value && !disabled}
        <button type="button" class="u-combo-clear" aria-label="Clear" onclick={() => commit(null)}>
          <Icon name="x" size={14} />
        </button>
      {/if}
    </div>
    {#if open}
      <div class="u-menu u-combo-list" id={listId} role="listbox">
        {#each filtered as o, i (o.value)}
          {@const prev = filtered[i - 1]}
          {#if o.group && o.group !== prev?.group}
            <div class="u-menu-heading" role="presentation">{o.group}</div>
          {/if}
          <div
            id={`${uid}-o${i}`}
            data-idx={i}
            role="option"
            tabindex="-1"
            aria-selected={o.value === value}
            aria-disabled={o.disabled || undefined}
            class={['u-menu-item', i === active ? 'is-highlighted' : '', o.value === value ? 'is-selected' : ''].filter(Boolean).join(' ')}
            onpointermove={() => (active = i)}
            onpointerdown={(e) => {
              e.preventDefault();
              if (!o.disabled) commit(o.value);
            }}
          >
            {#if o.person}
              <span class="u-menu-label"><Person name={o.label} sub={o.hint} email={o.person.email} kind={o.person.kind} /></span>
            {:else}
              <span class="u-menu-label">
                <span>{o.label}</span>
                {#if o.hint}<span class="u-menu-hint">{o.hint}</span>{/if}
              </span>
            {/if}
            {#if o.value === value}<span class="u-menu-check"><Icon name="check" /></span>{/if}
          </div>
        {/each}
        {#if customRow}
          <div
            id={`${uid}-o${filtered.length}`}
            data-idx={filtered.length}
            role="option"
            tabindex="-1"
            aria-selected="false"
            class={['u-menu-item', active === filtered.length ? 'is-highlighted' : ''].filter(Boolean).join(' ')}
            onpointermove={() => (active = filtered.length)}
            onpointerdown={(e) => {
              e.preventDefault();
              commit(query.trim());
            }}
          >
            <span class="u-menu-label"><span>Use “{query.trim()}”</span></span>
          </div>
        {/if}
        {#if total === 0}
          <div class="u-switch-empty">{emptyText}</div>
        {/if}
      </div>
    {/if}
  </div>
  {#if error}<span class="u-field-hint is-error">{error}</span>{:else if hint}<span class="u-field-hint">{hint}</span>{/if}
</div>
