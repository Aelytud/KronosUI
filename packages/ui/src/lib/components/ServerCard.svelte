<script lang="ts">
  import type { IconName, RailIconName, Tone } from '../platform/types.js';
  import Button from './Button.svelte';
  import CopyValue from './CopyValue.svelte';
  import Icon from './Icon.svelte';
  import Status from './Status.svelte';

  type ServerPhase = 'running' | 'starting' | 'stopping' | 'stopped' | 'degraded' | 'failed' | 'unknown';

  interface Props {
    name: string;
    template?: string;
    category?: string;
    icon?: IconName | RailIconName;
    uptime?: string;
    status: ServerPhase;
    address?: string;
    node?: string;
    /** Plain facts about the allocation, e.g. CPU 2 cores. Not live usage. */
    resources?: { label: string; value: string }[];
    href?: string;
    canPower?: boolean;
    busy?: boolean;
    onpower?: (action: 'start' | 'stop' | 'restart') => void;
    onclick?: () => void;
    class?: string;
  }

  let {
    name,
    template,
    category,
    icon = 'server',
    uptime,
    status,
    address,
    node,
    resources = [],
    href,
    canPower = true,
    busy = false,
    onpower,
    onclick,
    class: className = ''
  }: Props = $props();

  const tone = $derived<Tone | undefined>(
    status === 'running'
      ? 'success'
      : status === 'starting' || status === 'stopping'
        ? 'info'
        : status === 'degraded'
          ? 'warning'
          : status === 'failed'
            ? 'danger'
            : undefined
  );

  const label = $derived(
    status === 'running'
      ? 'Online'
      : status === 'starting'
        ? 'Starting'
        : status === 'stopping'
          ? 'Stopping'
          : status === 'stopped'
            ? 'Offline'
            : status === 'degraded'
              ? 'Degraded'
              : status === 'failed'
                ? 'Failed'
                : 'Unknown'
  );
</script>

<article class={['u-srv-card', `is-${status}`, className].filter(Boolean).join(' ')}>
  <header class="u-srv-head">
    <div class="u-srv-ident-row">
      <span class="u-srv-ico" aria-hidden="true">
        <Icon name={icon as IconName} size={16} />
      </span>
      <div class="u-srv-identity">
        {#if href}
          <a class="u-srv-name" {href}>{name}</a>
        {:else if onclick}
          <button type="button" class="u-srv-name" {onclick}>{name}</button>
        {:else}
          <span class="u-srv-name">{name}</span>
        {/if}
        <div class="u-srv-meta">
          {#each [template, category, node, uptime].filter(Boolean) as item, idx}
            {#if idx > 0}<span class="u-srv-sep" aria-hidden="true">·</span>{/if}
            <span>{item}</span>
          {/each}
        </div>
      </div>
    </div>
    <Status {tone} busy={status === 'starting' || status === 'stopping'}>{label}</Status>
  </header>

  {#if address}
    <div class="u-srv-addr">
      <CopyValue value={address} label="Server address" />
    </div>
  {/if}

  {#if resources.length}
    <dl class="u-srv-res">
      {#each resources as r (r.label)}
        <div><dt>{r.label}</dt><dd>{r.value}</dd></div>
      {/each}
    </dl>
  {/if}

  <footer class="u-srv-foot">
    {#if canPower && onpower}
      <div class="u-srv-power">
        {#if status === 'stopped' || status === 'failed' || status === 'unknown'}
          <Button size="sm" variant="success" icon="play" disabled={busy} onclick={() => onpower('start')}>
            Start
          </Button>
        {:else}
          <Button size="sm" variant="secondary" icon="refresh" disabled={busy} onclick={() => onpower('restart')}>
            Restart
          </Button>
          <Button size="sm" variant="danger" icon="stop" disabled={busy} onclick={() => onpower('stop')}>
            Stop
          </Button>
        {/if}
      </div>
    {/if}
    {#if href}
      <a class="u-btn u-btn-sm u-btn-ghost u-srv-open" {href}>
        Manage <Icon name="arrow-right" size={14} />
      </a>
    {:else if onclick}
      <Button size="sm" variant="ghost" onclick={onclick}>
        Manage <Icon name="arrow-right" size={14} />
      </Button>
    {/if}
  </footer>
</article>
