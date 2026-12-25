<script lang="ts">
  import Icon from './Icon.svelte';
  /**
   * A list of short values in one field: hostnames, labels, ports, allowed groups.
   * Enter or comma adds, Backspace on an empty field removes the last one, paste splits.
   */
  interface Props {
    value?: string[];
    label?: string;
    placeholder?: string;
    hint?: string;
    error?: string;
    disabled?: boolean;
    /** Return an error message to reject a value. */
    validate?: (v: string) => string | null;
    suggestions?: string[];
    onchange?: (value: string[]) => void;
    class?: string;
  }

  let {
    value = $bindable([]),
    label,
    placeholder = 'Add…',
    hint,
    error,
    disabled = false,
    validate,
    suggestions = [],
    onchange,
    class: className = ''
  }: Props = $props();

  const uid = $props.id();
  const inputId = `${uid}-in`;
  let draft = $state('');
  let localError = $state<string | null>(null);
  let inputEl = $state<HTMLInputElement | null>(null);

  function set(next: string[]): void {
    value = next;
    onchange?.(next);
  }

  function add(raw: string): boolean {
    const parts = raw.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    const next = [...value];
    for (const p of parts) {
      if (next.includes(p)) continue;
      const err = validate?.(p) ?? null;
      if (err) {
        localError = err;
        return false;
      }
      next.push(p);
    }
    localError = null;
    if (next.length !== value.length) set(next);
    return true;
  }

  function remove(i: number): void {
    set(value.filter((_, j) => j !== i));
    inputEl?.focus();
  }

  function onKey(e: KeyboardEvent): void {
    if ((e.key === 'Enter' || e.key === ',') && draft.trim()) {
      e.preventDefault();
      if (add(draft)) draft = '';
    } else if (e.key === 'Backspace' && draft === '' && value.length > 0) {
      e.preventDefault();
      set(value.slice(0, -1));
    }
  }

  function onPaste(e: ClipboardEvent): void {
    const text = e.clipboardData?.getData('text') ?? '';
    if (!/[,\n]/.test(text)) return;
    e.preventDefault();
    add(text);
  }

  const shownError = $derived(error ?? localError);
</script>

<div class={['u-field', className].filter(Boolean).join(' ')}>
  {#if label}<label class="u-field-label" for={inputId}>{label}</label>{/if}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div
    class={['u-input u-tags', shownError ? 'is-error' : '', disabled ? 'is-disabled' : ''].filter(Boolean).join(' ')}
    onclick={() => inputEl?.focus()}
  >
    <ul class="u-tags-list" aria-label={label ?? 'Values'}>
      {#each value as v, i (v)}
        <li class="u-tag">
          <span class="u-tag-text">{v}</span>
          {#if !disabled}
            <button type="button" class="u-tag-x" aria-label={`Remove ${v}`} onclick={() => remove(i)}><Icon name="x" size={12} /></button>
          {/if}
        </li>
      {/each}
    </ul>
    <input
      bind:this={inputEl}
      id={inputId}
      class="u-input-el u-tags-input"
      list={suggestions.length ? `${uid}-sug` : undefined}
      placeholder={value.length ? '' : placeholder}
      {disabled}
      bind:value={draft}
      onkeydown={onKey}
      onpaste={onPaste}
      onblur={() => {
        if (draft.trim() && add(draft)) draft = '';
      }}
    />
    {#if suggestions.length}
      <datalist id={`${uid}-sug`}>
        {#each suggestions.filter((s) => !value.includes(s)) as s (s)}<option value={s}></option>{/each}
      </datalist>
    {/if}
  </div>
  {#if shownError}<span class="u-field-hint is-error" role="alert">{shownError}</span>{:else if hint}<span class="u-field-hint">{hint}</span>{/if}
</div>
