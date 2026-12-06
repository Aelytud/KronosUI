<script lang="ts">
  import type { Snippet } from 'svelte';
  import { isMac, parseCombo } from '../platform/hotkeys.svelte.js';

  interface Props {
    combo?: string;
    class?: string;
    title?: string;
    children?: Snippet;
  }

  let { combo, class: className = '', title, children }: Props = $props();

  const KEY_GLYPH: Record<string, string[]> = {
    mod: [
      'M4.5 4.5h3v3h-3z',
      'M4.5 4.5V3.2a1.3 1.3 0 1 0-1.3 1.3h1.3',
      'M7.5 4.5V3.2a1.3 1.3 0 1 1 1.3 1.3H7.5',
      'M4.5 7.5v1.3a1.3 1.3 0 1 1-1.3-1.3h1.3',
      'M7.5 7.5v1.3a1.3 1.3 0 1 0 1.3-1.3H7.5'
    ],
    shift: ['M6 1.8l4.2 4.6H8.1v3.8H3.9V6.4H1.8z'],
    alt: ['M1.5 3h2.8l3.2 6h3', 'M7.5 3h3'],
    enter: ['M9.8 2.2v3.9a1.6 1.6 0 0 1-1.6 1.6H2.4', 'M4.4 5.7l-2 2 2 2'],
    backspace: ['M4.2 2.6h6.3v6.8H4.2L1.5 6z', 'M5.8 4.4l2.6 3.2', 'M8.4 4.4L5.8 7.6'],
    up: ['M6 10V2', 'M3 5l3-3 3 3'],
    down: ['M6 2v8', 'M3 7l3 3 3-3'],
    left: ['M10 6H2', 'M5 3L2 6l3 3'],
    right: ['M2 6h8', 'M7 3l3 3-3 3']
  };

  const KEY_TEXT: Record<string, string> = {
    esc: 'Esc',
    space: 'Space',
    tab: 'Tab',
    delete: 'Del',
    pageup: 'PgUp',
    pagedown: 'PgDn',
    home: 'Home',
    end: 'End'
  };

  function formatKeyText(k: string): string {
    if (k === 'mod' && !isMac) return 'Ctrl';
    if (k === 'alt' && !isMac) return 'Alt';
    if (k === 'shift' && !isMac) return 'Shift';
    return KEY_TEXT[k] ?? (k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1));
  }

  function hasGlyph(k: string): boolean {
    if ((k === 'mod' || k === 'alt' || k === 'shift') && !isMac) return false;
    return k in KEY_GLYPH;
  }

  const steps = $derived(combo ? parseCombo(combo) : []);
</script>

{#if combo}
  <kbd class={['u-kbd', className].filter(Boolean).join(' ')} {title}>
    {#each steps as step}
      {@const keys = step.split('+')}
      <span class="u-kbd-step">
        {#each keys as k, idx}
          <span
            class={['u-kbd-key', idx < keys.length - 1 && !hasGlyph(k) ? 'is-mod' : '']
              .filter(Boolean)
              .join(' ')}
          >
            {#if hasGlyph(k)}
              <svg
                class="u-key-glyph"
                viewBox="0 0 12 12"
                role="img"
                aria-label={k === 'mod' ? 'Command' : k}
              >
                {#each KEY_GLYPH[k] ?? [] as d}
                  <path {d} />
                {/each}
              </svg>
            {:else}
              {formatKeyText(k)}
            {/if}
          </span>
        {/each}
      </span>
    {/each}
  </kbd>
{:else}
  <kbd class={['u-kbd', className].filter(Boolean).join(' ')} {title}>
    {#if children}
      {@render children()}
    {/if}
  </kbd>
{/if}
