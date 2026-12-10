<script lang="ts">
  import type { Tone } from '../platform/types.js';
  import Badge from './Badge.svelte';
  import Button from './Button.svelte';
  import CopyValue from './CopyValue.svelte';
  import Icon from './Icon.svelte';
  import Progress from './Progress.svelte';
  import Status from './Status.svelte';

  type ServerPhase = 'running' | 'starting' | 'stopping' | 'stopped' | 'degraded' | 'failed' | 'unknown';

  interface Props {
    name: string;
    template?: string;
    status: ServerPhase;
    address?: string;
    node?: string;
    cpuPct?: number | null;
    cpuLabel?: string;
    memoryPct?: number | null;
    memoryLabel?: string;
    diskPct?: number | null;
    diskLabel?: string;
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
    status,
    address,
    node,
    cpuPct = null,
    cpuLabel,
    memoryPct = null,
    memoryLabel,
    diskPct = null,
    diskLabel,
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
    <div class="u-srv-identity">
      {#if href}
        <a class="u-srv-name" {href}>{name}</a>
      {:else if onclick}
        <button type="button" class="u-srv-name" {onclick}>{name}</button>
      {:else}
        <span class="u-srv-name">{name}</span>
      {/if}
      <div class="u-srv-tags">
        {#if template}<Badge tone="neutral">{template}</Badge>{/if}
        {#if node}<span class="u-srv-node"><Icon name="server" size={12} /> {node}</span>{/if}
      </div>
    </div>
    <Status {tone} pulse={status === 'running' || status === 'starting'}>{label}</Status>
  </header>

  {#if address}
    <div class="u-srv-addr">
      <CopyValue value={address} label="Server address" />
    </div>
  {/if}

  {#if cpuPct !== null || memoryPct !== null || diskPct !== null}
    <div class="u-srv-bars">
      {#if cpuPct !== null}
        <Progress value={cpuPct} label="CPU" meta={cpuLabel} />
      {/if}
      {#if memoryPct !== null}
        <Progress value={memoryPct} label="Memory" meta={memoryLabel} />
      {/if}
      {#if diskPct !== null}
        <Progress value={diskPct} label="Storage" meta={diskLabel} />
      {/if}
    </div>
  {/if}

  <footer class="u-srv-foot">
    {#if canPower && onpower}
      <div class="u-srv-power">
        {#if status === 'stopped' || status === 'failed' || status === 'unknown'}
          <Button size="sm" variant="primary" icon="play" disabled={busy} onclick={() => onpower('start')}>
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
