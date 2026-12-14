<script lang="ts" module>
  /** A dotted, empty tray: says "nothing here yet" without an icon font. */
  export const EMPTY_ART = ['+ - - - - - - +', ':             :', ':    . . .    :', ':             :', '+ - - - - - - +'].join('\n');
</script>

<script lang="ts">
  /*
   * "Nothing here yet": centred, a small ASCII drawing above a title, one line of help and an
   * optional action. Pass `art={false}` for a bare text block (e.g. inside a small card).
   */
  import type { Snippet } from 'svelte';
  import AsciiField from './AsciiField.svelte';

  interface Props {
    title: string;
    description?: string;
    /** ASCII drawing above the title; `false` hides it. */
    art?: string | false;
    backdrop?: boolean | 'contours' | 'grain';
    action?: Snippet;
  }

  let { title, description, art = EMPTY_ART, backdrop = false, action }: Props = $props();
  const pattern = $derived(backdrop === 'grain' ? 'grain' : 'contours');
</script>

<div class={['u-empty', backdrop ? 'has-backdrop' : ''].filter(Boolean).join(' ')}>
  {#if backdrop}
    <AsciiField {pattern} fade="edges" />
  {/if}
  {#if art}<pre class="u-empty-art" aria-hidden="true">{art}</pre>{/if}
  <p class="u-empty-text">
    <span class="u-empty-title">{title}</span>
    {#if description}<span class="u-empty-desc">{description}</span>{/if}
  </p>
  {#if action}
    <div class="u-empty-action">{@render action()}</div>
  {/if}
</div>
