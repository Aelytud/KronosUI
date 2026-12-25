<script lang="ts">
  /*
   * A page with a quiet ASCII drawing behind it. Goes around `PageLayout` or a flow, inside
   * KronosShell. Used on start pages, on the page of one thing, and wherever something is created
   * or added; lists, settings, access and tokens stay plain. See the guidelines.
   */
  import type { Snippet } from 'svelte';
  import type { AsciiStyleId } from '../ascii/engine.js';
  import AsciiLayer from './AsciiLayer.svelte';

  interface Props {
    variant: AsciiStyleId;
    strength?: number;
    speed?: number;
    /** Fades out in the middle, for a form or a flow in one column. */
    calm?: boolean;
    children: Snippet;
  }
  let { variant, strength = 0.2, speed = 0.5, calm = false, children }: Props = $props();
</script>

<div class="u-ground">
  <div class={['u-ground-art', calm && 'is-calm']} aria-hidden="true">{#key variant}<AsciiLayer {variant} {strength} {speed} drift />{/key}</div>
  {@render children()}
</div>
