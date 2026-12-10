<script lang="ts" module>
  import type { Tone } from '../platform/types.js';

  export interface SessionDockItem {
    id: string;
    name: string;
    templateName?: string;
    phase: string;
    tone?: Tone;
    idleText?: string;
    canOpen?: boolean;
    canExtend?: boolean;
    canStop?: boolean;
  }
</script>

<script lang="ts">
  import Button from './Button.svelte';
  import Status from './Status.svelte';

  interface Props {
    items: SessionDockItem[];
    onopen?: (id: string) => void;
    onextend?: (id: string) => void;
    onstop?: (id: string) => void;
    class?: string;
  }

  let { items, onopen, onextend, onstop, class: className = '' }: Props = $props();
</script>

{#if items.length > 0}
  <section class={['u-session-dock', className].filter(Boolean).join(' ')} aria-label="Active sessions">
    <div class="u-session-dock-head">
      <span class="u-session-dock-title">Active sessions</span>
      <span class="u-count">{items.length}</span>
    </div>
    <div class="u-session-dock-list">
      {#each items as item (item.id)}
        <div class="u-session-dock-item">
          <div class="u-session-dock-info">
            <Status
              tone={item.tone ?? 'info'}
              pulse={item.phase === 'Running' || item.phase === 'Starting'}
            >
              {item.phase}
            </Status>
            <div class="u-session-dock-names">
              <span class="u-session-dock-name">{item.templateName ?? item.name}</span>
              {#if item.idleText}
                <span class="u-session-dock-idle">{item.idleText}</span>
              {/if}
            </div>
          </div>
          <div class="u-session-dock-actions">
            {#if item.canOpen && onopen}
              <Button size="sm" variant="primary" icon="external-link" onclick={() => onopen(item.id)}>
                Open
              </Button>
            {/if}
            {#if item.canExtend && onextend}
              <Button size="sm" variant="secondary" icon="clock" onclick={() => onextend(item.id)}>
                Extend
              </Button>
            {/if}
            {#if item.canStop && onstop}
              <Button size="sm" variant="ghost" icon="stop" onclick={() => onstop(item.id)}>
                Stop
              </Button>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  </section>
{/if}
