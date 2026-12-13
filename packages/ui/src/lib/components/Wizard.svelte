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

  /**
   * A multi-step create flow (new server, new automation, new workspace): the steps on
   * the left, one step at a time on the right, Back / Next / Finish below. Earlier steps
   * can be revisited; later ones only after the ones before pass validation.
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
  <ol class="u-wizard-steps">
    {#each steps as s, i (s.id)}
      <li>
        <button
          type="button"
          class={['u-wizard-step', i === current ? 'is-current' : '', i < current ? 'is-done' : ''].filter(Boolean).join(' ')}
          aria-current={i === current ? 'step' : undefined}
          disabled={i > reached}
          onclick={() => go(i)}
        >
          <span class="u-wizard-num u-num" aria-hidden="true">{i < current ? '✓' : i + 1}</span>
          <span class="u-wizard-text">
            <span class="u-wizard-label">{s.label}{#if s.optional}<span class="u-muted"> (optional)</span>{/if}</span>
            {#if s.hint}<span class="u-wizard-hint">{s.hint}</span>{/if}
          </span>
        </button>
      </li>
    {/each}
  </ol>
  <section class="u-wizard-body" aria-label={steps[current]?.label}>
    {#if steps[current]}
      <h2 class="u-wizard-title">{steps[current]?.label}</h2>
      {@render step(steps[current]!, current)}
    {/if}
    {#if error}<Callout tone="danger" word="Check">{error}</Callout>{/if}
    <footer class="u-wizard-foot">
      {#if oncancel}<Button variant="ghost" onclick={oncancel}>Cancel</Button>{/if}
      <span class="u-wizard-spacer"></span>
      {#if current > 0}<Button variant="secondary" onclick={() => go(current - 1)}>Back</Button>{/if}
      <Button variant="primary" loading={busy} onclick={next}>{last ? finishLabel : 'Next'}</Button>
    </footer>
  </section>
</div>
