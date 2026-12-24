<script lang="ts">
  import Button from './Button.svelte';
  import Combobox, { type ComboOption } from './Combobox.svelte';
  import Person from './Person.svelte';

  /** Several people or groups: search on top, the chosen ones with their picture below. */
  interface Props {
    options: ComboOption[];
    value?: string[];
    label?: string;
    hint?: string;
    placeholder?: string;
    /** Accept names that are not in the list, for when there is no directory. */
    allowCustom?: boolean;
    disabled?: boolean;
    onchange?: (value: string[]) => void;
  }
  let { options, value = $bindable([]), label, hint, placeholder = 'Name or username', allowCustom = false, disabled = false, onchange }: Props = $props();

  let draft = $state<string | null>(null);
  const open = $derived(options.filter((o) => !value.includes(o.value)));
  const of = (v: string) => options.find((o) => o.value === v);

  function set(next: string[]): void {
    value = next;
    onchange?.(next);
  }
  function add(v: string | null): void {
    draft = null;
    if (v && !value.includes(v)) set([...value, v]);
  }
</script>

<div class="u-people">
  <Combobox {label} {hint} {placeholder} {allowCustom} {disabled} options={open} bind:value={draft} emptyText={options.length ? 'Nobody else matches' : 'Nobody to choose from'} onchange={add} />
  {#if value.length}
    <ul class="u-people-picked">
      {#each value as v (v)}
        {@const o = of(v)}
        <li>
          <Person name={o?.label ?? v} sub={o?.hint} email={o?.person?.email} kind={o?.person?.kind} />
          <Button size="sm" variant="ghost" icon="x" label="Remove {o?.label ?? v}" {disabled} onclick={() => set(value.filter((x) => x !== v))} />
        </li>
      {/each}
    </ul>
  {/if}
</div>
