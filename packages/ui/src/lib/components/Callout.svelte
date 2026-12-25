<script lang="ts">
  import type { Snippet } from 'svelte';
  import { reducedMotion } from '../platform/motion.js';
  import type { Tone } from '../platform/types.js';
  import Button from './Button.svelte';
  import Status from './Status.svelte';

  interface Props {
    tone?: Tone;
    /** The word in front. Left out it follows the tone: Note, Warning, Problem. */
    word?: string;
    /** The glyph pings: something is happening right now. */
    pulse?: boolean;
    action?: Snippet;
    /** Adds a close button. The parent removes the Callout; it folds away. */
    ondismiss?: () => void;
    children?: Snippet;
  }

  let { tone = 'info', word, pulse = false, action, ondismiss, children }: Props = $props();
  const lead = $derived(word ?? (tone === 'danger' ? 'Problem' : tone === 'warning' ? 'Warning' : 'Note'));
  // Folds shut first, then tells the parent, so the page below slides up instead of jumping.
  let leaving = $state(false);
  function dismiss(): void {
    if (!ondismiss) return;
    const done = ondismiss;
    if (reducedMotion()) return done();
    leaving = true;
    window.setTimeout(done, 180);
  }
</script>

<div class={['u-callout-shell', leaving ? 'is-leaving' : ''].filter(Boolean).join(' ')}>
  <div class="u-callout-fold">
  <div class="u-callout">
    <span class="u-callout-word">
      <Status {tone} {pulse}>{lead}</Status>
    </span>
    <div class="u-callout-text">
      {#if children}{@render children()}{/if}
    </div>
    {#if action}
      <div class="u-callout-action">{@render action()}</div>
    {/if}
    {#if ondismiss}
      <Button size="sm" variant="ghost" icon="x" label="Dismiss" tooltip={false} class="u-callout-close" onclick={dismiss} />
    {/if}
  </div>
  </div>
</div>
