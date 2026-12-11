<script lang="ts">
  import type { IconName, RailIconName, SemanticColor, Tone } from '../platform/types.js';
  import Badge from './Badge.svelte';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';
  import Status from './Status.svelte';

  interface Props {
    name: string;
    description?: string;
    category?: string;
    icon?: RailIconName;
    persistence?: 'ephemeral' | 'persistent';
    resources?: string;
    statusLabel?: string;
    statusTone?: Tone;
    disabled?: boolean;
    launching?: boolean;
    selected?: boolean;
    onlaunch?: () => void;
    onselect?: () => void;
    class?: string;
  }

  let {
    name,
    description,
    category,
    icon = 'monitor',
    persistence = 'ephemeral',
    resources,
    statusLabel = 'Available',
    statusTone = 'success',
    disabled = false,
    launching = false,
    selected = false,
    onlaunch,
    onselect,
    class: className = ''
  }: Props = $props();

  const hue = $derived([...name].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 360, 17));
  const catTone = $derived.by<SemanticColor>(() => {
    const c = (category ?? '').toLowerCase();
    if (c.includes('browser') || c.includes('web')) return 'amber';
    if (c.includes('desktop')) return 'indigo';
    if (c.includes('dev') || c.includes('code') || c.includes('ide')) return 'sky';
    if (c.includes('creative') || c.includes('gpu') || c.includes('game')) return 'violet';
    return 'sky';
  });
</script>

<article
  class={['u-ws-tile', selected ? 'is-selected' : '', disabled ? 'is-disabled' : '', className]
    .filter(Boolean)
    .join(' ')}
  style:--h={hue}
>
  <button type="button" class="u-ws-tile-head" onclick={onselect}>
    <span class="u-ws-tile-mark">
      <Icon name={icon as IconName} size={22} />
    </span>
    <span class="u-ws-tile-badges">
      {#if category}<Badge tone={catTone}>{category}</Badge>{/if}
      <Badge tone={persistence === 'persistent' ? 'teal' : 'neutral'}>
        {persistence === 'persistent' ? 'Persistent' : 'Ephemeral'}
      </Badge>
    </span>
  </button>

  <div class="u-ws-tile-body">
    <button type="button" class="u-ws-tile-title" onclick={onselect}>{name}</button>
    {#if description}
      <p class="u-ws-tile-desc">{description}</p>
    {/if}
  </div>

  <footer class="u-ws-tile-foot">
    <div class="u-ws-tile-meta">
      <Status tone={statusTone} quiet>{statusLabel}</Status>
      {#if resources}<span class="u-ws-tile-res u-mono">{resources}</span>{/if}
    </div>
    {#if onlaunch}
      <Button
        size="sm"
        variant="success"
        icon="play"
        disabled={disabled || launching}
        loading={launching}
        onclick={onlaunch}
      >
        Launch
      </Button>
    {/if}
  </footer>
</article>
