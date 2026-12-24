<script lang="ts">
  import type { StepItem } from '../platform/types.js';
  import Icon from './Icon.svelte';

  interface Props {
    items: StepItem[];
    current: number;
    vertical?: boolean;
    running?: boolean;
    failed?: boolean;
    /**
     * Numbered circles joined by short rules, for the steps of a create flow shown above it
     * (1 Choose — 2 Set up — 3 Deploy). Done steps show a check and, with `onselect`, can
     * be clicked to go back; later steps cannot.
     */
    numbered?: boolean;
    onselect?: (index: number) => void;
    /** Colour of the progress, e.g. of the app that starts. */
    tint?: string;
  }

  let {
    items,
    current,
    vertical = false,
    running = false,
    failed = false,
    numbered = false,
    onselect,
    tint
  }: Props = $props();
</script>

{#if numbered}
<ol class="u-steps is-numbered" aria-label="Steps">
  {#each items as item, idx}
    {@const isDone = idx < current}
    {@const isCurrent = idx === current}
    <li class={['u-nstep', isDone ? 'is-done' : '', isCurrent ? 'is-current' : '', isCurrent && failed ? 'is-failed' : ''].filter(Boolean).join(' ')} aria-current={isCurrent ? 'step' : undefined}>
      {#if onselect && isDone}
        <button type="button" class="u-nstep-pick" onclick={() => onselect(idx)}>
          <span class="u-nstep-num" aria-hidden="true"><Icon name="check" /></span>
          <span class="u-nstep-label">{item.label}<span class="u-sr-only"> (done, go back)</span></span>
        </button>
      {:else}
        <span class="u-nstep-num" aria-hidden="true">{#if isDone}<Icon name="check" />{:else if isCurrent && failed}<Icon name="x" />{:else}{idx + 1}{/if}</span>
        <span class="u-nstep-label">{item.label}{#if isDone}<span class="u-sr-only"> (done)</span>{/if}</span>
      {/if}
    </li>
  {/each}
</ol>
{:else}

<ol class={['u-steps', vertical ? 'is-vertical' : '', tint ? 'is-tinted' : ''].filter(Boolean).join(' ')} style:--step-c={tint}>
  {#each items as item, idx}
    {@const isDone = idx < current}
    {@const isCurrent = idx === current}
    {@const isFailed = isCurrent && failed}
    {@const isRunning = isCurrent && running && !failed}
    {@const isTodo = idx > current}
    {@const pct = isDone ? 100 : isCurrent ? (item.progress ?? (running ? 60 : 100)) : 0}
    <li
      class={[
        'u-step',
        isDone ? 'is-done' : '',
        isCurrent ? 'is-current' : '',
        isRunning ? 'is-running' : '',
        isFailed ? 'is-failed' : '',
        isTodo ? 'is-todo' : '',
        item.progress !== undefined ? 'has-progress' : '',
        onselect ? 'is-pickable' : ''
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span class="u-step-bar" aria-hidden="true">
        <span
          class="u-step-fill"
          style:transform={vertical ? `scaleY(${pct / 100})` : `scaleX(${pct / 100})`}
        ></span>
      </span>
      <div class="u-step-text">
        {#if onselect}
          <button type="button" class="u-step-pick" onclick={() => onselect(idx)}>
            <span class="u-step-label">
              {#if isDone}
                <Icon name="check" class="u-step-mark" />
              {:else if isFailed}
                <Icon name="x" class="u-step-mark" />
              {/if}
              <span>{item.label}</span>
            </span>
          </button>
        {:else}
          <span class="u-step-label">
            {#if isDone}
              <Icon name="check" class="u-step-mark" />
            {:else if isFailed}
              <Icon name="x" class="u-step-mark" />
            {/if}
            <span>{item.label}</span>
          </span>
        {/if}
        {#if item.hint}
          <span class="u-step-hint">{item.hint}</span>
        {/if}
        {#if item.detail}
          <span class="u-step-detail">{item.detail}</span>
        {/if}
      </div>
    </li>
  {/each}
</ol>
{/if}
