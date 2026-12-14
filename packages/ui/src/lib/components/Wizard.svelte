<script lang="ts" module>
  export interface WizardStep {
    id: string;
    label: string;
    hint?: string;
    /** Return an error message to block "Next". */
    validate?: () => string | null;
    optional?: boolean;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import Button from './Button.svelte';
  import Callout from './Callout.svelte';
  import Icon from './Icon.svelte';
  import Steps from './Steps.svelte';

  /**
   * A multi-step create flow (new server, new automation, new workspace), laid out like
   * Cloudflare's: numbered steps on top, one step at a time in a card, Back on the left and
   * Next / Finish on the right. Done steps can be revisited from the step row.
   */
  interface Props {
    steps: WizardStep[];
    current?: number;
    finishLabel?: string;
    busy?: boolean;
    step: Snippet<[WizardStep, number]>;
    onfinish: () => void | Promise<void>;
    oncancel?: () => void;
    class?: string;
  }

  let { steps, current = $bindable(0), finishLabel = 'Create', busy = false, step, onfinish, oncancel, class: className = '' }: Props = $props();

  let error = $state<string | null>(null);
  let reached = $state(0);
  const last = $derived(current === steps.length - 1);

  function check(i: number): boolean {
    const msg = steps[i]?.validate?.() ?? null;
    error = msg;
    return !msg;
  }
  function next(): void {
    if (!check(current)) return;
    if (last) {
      void onfinish();
      return;
    }
    current += 1;
    reached = Math.max(reached, current);
  }
  function go(i: number): void {
    if (i === current || i > reached) return;
    if (i > current && !check(current)) return;
    error = null;
    current = i;
  }
</script>

<div class={['u-wizard', className].filter(Boolean).join(' ')}>
  <Steps numbered items={steps.map((s) => ({ label: s.optional ? `${s.label} (optional)` : s.label }))} {current} onselect={(i) => go(i)} />
  <section class="u-flow-card" aria-label={steps[current]?.label}>
    {#if steps[current]}
      <header class="u-flow-head">
        <h2 class="u-flow-title">{steps[current]?.label}</h2>
        {#if steps[current]?.hint}<p class="u-flow-lede">{steps[current]?.hint}</p>{/if}
      </header>
      {@render step(steps[current]!, current)}
    {/if}
    {#if error}<Callout tone="danger" word="Check">{error}</Callout>{/if}
    <footer class="u-flow-foot">
      {#if current > 0}
        <button type="button" class="u-flow-link" onclick={() => go(current - 1)}><Icon name="chevron-left" size={14} />Back</button>
      {:else if oncancel}
        <button type="button" class="u-flow-link" onclick={oncancel}>Cancel</button>
      {/if}
      <span class="u-flow-foot-spacer"></span>
      <Button variant="primary" loading={busy} onclick={next}>{last ? finishLabel : 'Next'}</Button>
    </footer>
  </section>
</div>
