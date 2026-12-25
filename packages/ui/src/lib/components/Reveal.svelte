<script lang="ts">
  import type { Snippet } from 'svelte';
  import { reveal } from '../platform/motion.js';

  /**
   * Fields that only sometimes apply. They open and close in height instead of appearing at once,
   * and what stands below glides along. Several fields inside keep the spacing of the stack around.
   */
  interface Props {
    when: unknown;
    children: Snippet;
    class?: string;
  }
  let { when, children, class: className = '' }: Props = $props();
</script>

{#if when}<div class={['u-reveal', className].filter(Boolean).join(' ')} transition:reveal>{@render children()}</div>{/if}
