<script lang="ts">
  import { reducedMotion } from '../platform/motion.js';

  /**
   * A text spinner, as in a terminal: braille dots by default, or a bar, an arc or a pulse.
   * Sits inline with text and takes its colour; for a status that is busy in a mono context.
   */
  interface Props {
    kind?: 'dots' | 'bar' | 'arc' | 'pulse';
    /** Words after the glyph, e.g. "syncing". */
    label?: string;
    interval?: number;
    class?: string;
  }

  let { kind = 'dots', label, interval, class: className = '' }: Props = $props();

  const FRAMES: Record<NonNullable<Props['kind']>, string[]> = {
    dots: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
    bar: ['[    ]', '[=   ]', '[==  ]', '[=== ]', '[ ===]', '[  ==]', '[   =]', '[    ]'],
    arc: ['◜', '◠', '◝', '◞', '◡', '◟'],
    pulse: ['·', '•', '●', '•']
  };
  const frames = $derived(FRAMES[kind]);
  let i = $state(0);
  $effect(() => {
    if (reducedMotion()) return;
    const t = setInterval(() => (i = (i + 1) % frames.length), interval ?? (kind === 'bar' ? 110 : 80));
    return () => clearInterval(t);
  });
</script>

<span class={['u-aspin', `is-${kind}`, className].filter(Boolean).join(' ')} role="status">
  <span class="u-aspin-glyph" aria-hidden="true">{frames[i % frames.length]}</span>
  {#if label}<span class="u-aspin-label">{label}</span>{:else}<span class="u-sr">Loading</span>{/if}
</span>
