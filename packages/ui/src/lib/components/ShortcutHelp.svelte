<script lang="ts">
  import { getRegisteredHotkeys, registerHotkey } from '../platform/hotkeys.svelte.js';
  import { keyNavActive, keyNavGameKeys } from '../platform/keynav.js';
  import Dialog from './Dialog.svelte';
  import Kbd from './Kbd.svelte';

  interface Props {
    hotkey?: string;
    open?: boolean;
  }

  let { hotkey = '?', open = $bindable(false) }: Props = $props();

  $effect(() => {
    if (!hotkey) return;
    return registerHotkey(
      hotkey,
      () => {
        open = !open;
      },
      { label: 'Keyboard shortcuts', group: 'Global' }
    );
  });

  const grouped = $derived.by(() => {
    const map = new Map<string, Array<{ combo: string; label: string }>>();
    // A combo is listed once, under the group that registered it first (the sidebar and the
    // command menu both register "g s"; the help should not show it twice).
    const seen = new Set<string>();
    for (const hk of getRegisteredHotkeys()) {
      if (!hk.label) continue;
      const norm = hk.steps.join(' ');
      if (seen.has(norm)) continue;
      seen.add(norm);
      const group = hk.group ?? 'Actions';
      const list = map.get(group) ?? [];
      if (!list.some((item) => item.combo === hk.combo)) {
        list.push({ combo: hk.combo, label: hk.label });
      }
      map.set(group, list);
    }
    const out = Array.from(map.entries());
    if (keyNavActive()) {
      const g = keyNavGameKeys();
      out.unshift([
        'Moving around',
        [
          { combo: 'up', label: g ? 'Move up (or W)' : 'Move to the control above' },
          { combo: 'down', label: g ? 'Move down (or S)' : 'Move to the control below' },
          { combo: 'left', label: g ? 'Move left (or A)' : 'Move to the control on the left' },
          { combo: 'right', label: g ? 'Move right (or D)' : 'Move to the control on the right' },
          { combo: 'tab', label: 'Next control in reading order' },
          ...(g ? [{ combo: 'e', label: 'Open or press (or Enter)' }, { combo: 'q', label: 'Close or go back (or Escape)' }] : [{ combo: 'enter', label: 'Open or press' }, { combo: 'escape', label: 'Close, or leave a text field' }])
        ]
      ]);
    }
    return out;
  });
</script>

<Dialog bind:open title="Keyboard shortcuts" maxWidth="640px">
  {#if grouped.length === 0}
    <p class="u-muted">No keyboard shortcuts registered on this view.</p>
  {:else}
    <div class="u-keys">
      {#each grouped as [groupName, items]}
        <div class="u-keys-group">
          <h3>{groupName}</h3>
          {#each items as item}
            <div class="u-keys-row">
              <span>{item.label}</span>
              <Kbd combo={item.combo} />
            </div>
          {/each}
        </div>
      {/each}
    </div>
  {/if}
</Dialog>
