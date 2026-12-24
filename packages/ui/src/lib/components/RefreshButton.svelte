<script lang="ts">
  import type { Snippet } from 'svelte';
  import Button from './Button.svelte';

  /**
   * Reloads what is on the page and always shows that it did: the arrow turns for at least one
   * round, the reloaded content dims, then a check confirms it, also when nothing changed.
   */
  interface Props {
    /** Reloads. Await the work here; `false` or an error means it did not work. */
    onrefresh: () => unknown;
    label?: string;
    size?: 'sm' | 'md';
    variant?: 'primary' | 'secondary' | 'ghost';
    shortcut?: string;
    /** A load started elsewhere, e.g. by a timer. */
    loading?: boolean;
    disabled?: boolean;
    /** Text beside the icon. Without it the button is only the icon. */
    children?: Snippet;
  }

  let {
    onrefresh,
    label = 'Refresh',
    size = 'md',
    variant = 'secondary',
    shortcut,
    loading = false,
    disabled = false,
    children
  }: Props = $props();

  const TURN = 650;
  let phase = $state<'idle' | 'turning' | 'done'>('idle');
  let anchor = $state<HTMLSpanElement | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** What gets dimmed: the marked region, else the panel the button is in, else the page. */
  const region = () => anchor?.closest<HTMLElement>('[data-refresh-region], .u-panel, .u-main-col') ?? null;

  async function run(): Promise<void> {
    if (phase === 'turning') return;
    clearTimeout(timer);
    phase = 'turning';
    const el = region();
    el?.classList.remove('is-reloaded');
    el?.classList.add('is-reloading');
    let ok = true;
    try {
      const [result] = await Promise.all([onrefresh(), new Promise((r) => setTimeout(r, TURN))]);
      ok = result !== false;
    } catch {
      ok = false;
    }
    el?.classList.replace('is-reloading', 'is-reloaded');
    phase = ok ? 'done' : 'idle';
    timer = setTimeout(() => {
      phase = 'idle';
      el?.classList.remove('is-reloaded');
    }, 1400);
  }

  $effect(() => () => clearTimeout(timer));

  const cls = $derived(['u-refresh', phase === 'turning' || (loading && phase === 'idle') ? 'is-turning' : '', phase === 'done' ? 'is-done' : ''].filter(Boolean).join(' '));
</script>

<span class="u-refresh-root" bind:this={anchor}>
  <Button {size} {variant} {shortcut} {disabled} {label} {children} icon={phase === 'done' ? 'check' : 'refresh'} class={cls} aria-busy={phase === 'turning'} onclick={() => void run()} />
  <span class="u-sr-only" role="status">{phase === 'done' ? 'Up to date' : ''}</span>
</span>
