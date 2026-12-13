<script lang="ts">
  import { getRegisteredHotkeys, registerHotkey } from '../platform/hotkeys.svelte.js';
  import { keyNavActive } from '../platform/keynav.js';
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
    for (const hk of getRegisteredHotkeys()) {
      if (!hk.label) continue;
      const group = hk.group ?? 'Actions';
      const list = map.get(group) ?? [];
      if (!list.some((item) => item.combo === hk.combo)) {
        list.push({ combo: hk.combo, label: hk.label });
      }
      map.set(group, list);
    }
    const out = Array.from(map.entries());
    if (keyNavActive()) {
      out.unshift([
        'Moving around',
        [
          { combo: 'up', label: 'Move up (or W)' },
          { combo: 'down', label: 'Move down (or S)' },
          { combo: 'left', label: 'Move left (or A)' },
          { combo: 'right', label: 'Move right (or D)' },
          { combo: 'e', label: 'Open or press (or Enter)' },
          { combo: 'q', label: 'Close or go back (or Escape)' }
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
