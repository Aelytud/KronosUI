<script lang="ts">
  import type { Tone, TopoNodeKind } from '../platform/types.js';
  import Status from './Status.svelte';

  interface Props {
    x: number;
    y: number;
    id?: string;
    name: string;
    kind?: TopoNodeKind;
    kindLabel?: string;
    addr?: string;
    facts?: string;
    status?: { tone?: Tone; label: string };
    meters?: Array<{ label: string; value: number }>;
    selected?: boolean;
    dim?: boolean;
    onclick?: () => void;
  }

  let {
    x,
    y,
    name,
    kind = 'server',
    kindLabel,
    addr,
    facts,
    status,
    meters = [],
    selected = false,
    dim = false,
    onclick
  }: Props = $props();

  const KIND_PATHS: Record<TopoNodeKind, string[]> = {
    cloud: ['M5.5 13h7.5a3 3 0 0 0 .3-6A4 4 0 0 0 5.5 8 2.5 2.5 0 0 0 5.5 13z'],
    firewall: ['M9 2L14 4.2v4.5c0 3.3-2.1 5.4-5 6.3-2.9-.9-5-3-5-6.3V4.2z'],
    switch: ['M2.5 6h13v6h-13z', 'M5 9h1.5', 'M8.5 9h1.5', 'M12 9h1.5'],
    server: ['M3 3.5h12v4.5H3z', 'M3 10h12v4.5H3z', 'M5 5.8h.5', 'M5 12.2h.5'],
    nas: ['M4 3h10v12H4z', 'M6.5 6h5', 'M6.5 9h5', 'M6.5 12h5'],
    cluster: ['M9 2.5L14.5 5.5v6L9 14.5 3.5 11.5v-6z', 'M9 8.5v6', 'M3.5 5.5L9 8.5l5.5-3'],
    gpu: ['M4 5h10v8H4z', 'M7 7.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z', 'M11 7.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z']
  };

  const toneClass = $derived(
    status?.tone === 'warning'
      ? 'is-warning'
      : status?.tone === 'danger'
        ? 'is-danger'
        : ''
  );
</script>

<button
  type="button"
  class={[
    'u-node',
    selected ? 'is-selected' : '',
    toneClass,
    dim ? 'is-dim' : ''
  ]
    .filter(Boolean)
    .join(' ')}
  style:left="{x}px"
  style:top="{y}px"
  {onclick}
>
  <span class="u-node-icon">
    <svg viewBox="0 0 18 18" aria-hidden="true">
      {#each KIND_PATHS[kind] as d}
        <path {d} />
      {/each}
    </svg>
    {#if status?.tone === 'warning' || status?.tone === 'danger'}
      <span class="u-node-badge" aria-hidden="true">
        <svg viewBox="0 0 14 14">
          <circle cx="7" cy="7" r="5" />
          <path d="M7 4.5v3M7 9.5v.2" />
        </svg>
      </span>
    {/if}
  </span>

  <span class="u-node-text">
    <span class="u-node-name">{name}</span>
    {#if addr}
      <span class="u-node-addr">{addr}</span>
    {/if}
  </span>

  {#if status || meters.length > 0 || facts}
    <div class={['u-node-card', y > 220 ? 'is-top' : 'is-bottom', x > 620 ? 'is-end' : ''].filter(Boolean).join(' ')}>
      <div class="u-node-card-head">
        <span>{kindLabel ?? kind}</span>
        {#if status}
          <Status tone={status.tone}>{status.label}</Status>
        {/if}
      </div>
      {#each meters as m}
        <div class="u-node-meter">
          <span class="u-node-meter-label">{m.label}</span>
          <span class="u-node-meter-track">
            <span
              class={[
                'u-node-meter-fill',
                m.value >= 85 ? 'is-danger' : m.value >= 65 ? 'is-warning' : ''
              ]
                .filter(Boolean)
                .join(' ')}
              style:width="{Math.min(100, Math.max(0, m.value))}%"
            ></span>
          </span>
          <span class="u-node-meter-value">{m.value}%</span>
        </div>
      {/each}
      {#if facts}
        <div class="u-node-card-foot">{facts}</div>
      {/if}
    </div>
  {/if}
</button>
