<script lang="ts">
  import type { StepItem } from '../platform/types.js';
  import Icon from './Icon.svelte';

  interface Props {
    items: StepItem[];
    current: number;
    vertical?: boolean;
    running?: boolean;
    failed?: boolean;
    onselect?: (index: number) => void;
  }

  let {
    items,
    current,
    vertical = false,
    running = false,
    failed = false,
    onselect
  }: Props = $props();
</script>

<ol class={['u-steps', vertical ? 'is-vertical' : ''].filter(Boolean).join(' ')}>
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
