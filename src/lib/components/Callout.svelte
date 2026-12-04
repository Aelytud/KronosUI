<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Tone } from '../platform/types.js';
  import Status from './Status.svelte';

  interface Props {
    tone?: Tone;
    word?: string;
    action?: Snippet;
    children?: Snippet;
  }

  let { tone = 'info', word = 'Note', action, children }: Props = $props();
</script>

<div class="u-callout">
  <span class="u-callout-word">
    <Status {tone}>{word}</Status>
  </span>
  <div class="u-callout-text">
    {#if children}{@render children()}{/if}
  </div>
  {#if action}
    <div class="u-callout-action">{@render action()}</div>
  {/if}
</div>
