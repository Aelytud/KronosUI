<script lang="ts">
  import { slide } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { registerHotkey } from '../platform/hotkeys.svelte.js';
  import { reducedMotion } from '../platform/motion.js';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';

  /**
   * Standard floating bottom bar for form-based settings and multi-field edits.
   * Appears when `dirty` is true, supports `mod+s` shortcut, and keeps
   * Discard + Save aligned cleanly across all Kronos apps.
   */
  interface Props {
    dirty: boolean;
    saving?: boolean;
    error?: string | null;
    summary?: string;
    saveLabel?: string;
    discardLabel?: string;
    onsave: () => void | Promise<void>;
    ondiscard: () => void;
    hotkey?: boolean;
    class?: string;
  }

  let {
    dirty,
    saving = false,
    error = null,
    summary = 'You have unsaved changes',
    saveLabel = 'Save changes',
    discardLabel = 'Discard',
    onsave,
    ondiscard,
    hotkey = true,
    class: className = ''
  }: Props = $props();

  $effect(() => {
    if (!dirty || !hotkey) return;
    return registerHotkey('mod+s', () => {
      if (!saving) void onsave();
    });
  });

  const dur = $derived(reducedMotion() ? 0 : 180);
</script>

{#if dirty}
  <div
    class={['u-sticky-save-wrap', className].filter(Boolean).join(' ')}
    transition:slide={{ duration: dur, easing: cubicOut }}
    role="region"
    aria-label="Unsaved changes"
  >
    <div class="u-sticky-save">
      <div class="u-sticky-save-text">
        <Icon name="info" size={16} />
        <div class="u-sticky-save-copy">
          <span class="u-sticky-save-msg">{summary}</span>
          {#if error}
            <span class="u-sticky-save-err">{error}</span>
          {/if}
        </div>
      </div>
      <div class="u-sticky-save-actions">
        <Button variant="ghost" size="sm" disabled={saving} onclick={ondiscard}>
          {discardLabel}
        </Button>
        <Button
          variant="primary"
          size="sm"
          shortcut={hotkey ? 'mod+s' : undefined}
          loading={saving}
          onclick={() => void onsave()}
        >
          {saveLabel}
        </Button>
      </div>
    </div>
  </div>
{/if}
