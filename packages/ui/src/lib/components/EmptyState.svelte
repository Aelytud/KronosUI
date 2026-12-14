<script lang="ts">
  /*
   * "Nothing here yet": a title, one line saying what to do about it, and the action that does it.
   * Text only. ASCII art belongs in backgrounds (AsciiBackdrop, AsciiField), not in place of a
   * picture or an icon inside the interface.
   */
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    description?: string;
    /** Left-aligned, for lists and tables where the text should start where the rows start. */
    align?: 'center' | 'start';
    action?: Snippet;
  }

  let { title, description, align = 'center', action }: Props = $props();
</script>

<div class={['u-empty', align === 'start' ? 'is-start' : ''].filter(Boolean).join(' ')}>
  <p class="u-empty-text">
    <span class="u-empty-title">{title}</span>
    {#if description}<span class="u-empty-desc">{description}</span>{/if}
  </p>
  {#if action}
    <div class="u-empty-action">{@render action()}</div>
  {/if}
</div>
