<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { IconName, RailIconName } from '../platform/types.js';
  import Icon from './Icon.svelte';

  /**
   * An app in a launcher: its mark, name and one line about it. The whole
   * tile opens the app; a star pins it to favourites. Without an image the
   * mark is drawn from the name (two letters on a hue picked from the name),
   * so a grid of self-hosted apps still looks deliberate.
   */
  interface Props {
    name: string;
    description?: string;
    href?: string;
    /** Logo URL; falls back to the generated mark. */
    image?: string;
    /** Or an icon from the set instead of letters. */
    icon?: IconName | RailIconName;
    /** Hue 0–360 for the generated mark; derived from the name when unset. */
    hue?: number;
    /** Opens in a new tab and shows the external arrow. */
    external?: boolean;
    favorite?: boolean;
    onfavorite?: (next: boolean) => void;
    /** Small line under the description: "Running · 2 sessions". */
    meta?: string;
    /** The app cannot be opened right now. */
    disabled?: boolean;
    size?: 'md' | 'lg';
    onclick?: (e: MouseEvent) => void;
    /** Extra actions shown on hover, e.g. a menu button. */
    actions?: Snippet;
    class?: string;
  }

  let {
    name,
    description,
    href,
    image,
    icon,
    hue,
    external = false,
    favorite,
    onfavorite,
    meta,
    disabled = false,
    size = 'md',
    onclick,
    actions,
    class: className = ''
  }: Props = $props();

  const letters = $derived.by(() => {
    const parts = name.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean);
    return (parts.length > 1 ? parts[0]![0]! + parts[1]![0]! : (parts[0] ?? '?').slice(0, 2)).toUpperCase();
  });
  const h = $derived(hue ?? [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7));
  let broken = $state(false);
</script>

<div class={['u-app-tile', `is-${size}`, disabled ? 'is-disabled' : '', className].filter(Boolean).join(' ')}>
  <a
    class="u-app-tile-main"
    href={disabled ? undefined : href}
    target={external ? '_blank' : undefined}
    rel={external ? 'noopener noreferrer' : undefined}
    aria-disabled={disabled || undefined}
    onclick={(e) => {
      if (disabled) e.preventDefault();
      else onclick?.(e);
    }}
  >
    <span class="u-app-mark" style:--h={h}>
      {#if image && !broken}
        <img src={image} alt="" loading="lazy" onerror={() => (broken = true)} />
      {:else if icon}
        <Icon name={icon as IconName} size={size === 'lg' ? 24 : 20} />
      {:else}
        <span class="u-app-letters">{letters}</span>
      {/if}
    </span>
    <span class="u-app-text">
      <span class="u-app-name">
        {name}
        {#if external}<Icon name="arrow-up-right" size={12} class="u-app-ext" />{/if}
      </span>
      {#if description}<span class="u-app-desc">{description}</span>{/if}
      {#if meta}<span class="u-app-meta">{meta}</span>{/if}
    </span>
  </a>
  {#if onfavorite || actions}
    <span class="u-app-tools">
      {@render actions?.()}
      {#if onfavorite}
        <button
          type="button"
          class={['u-app-star', favorite ? 'is-on' : ''].filter(Boolean).join(' ')}
          aria-pressed={favorite}
          aria-label={favorite ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
          onclick={() => onfavorite?.(!favorite)}
        >
          <Icon name="star" size={14} weight={favorite ? 'bold' : 'regular'} />
        </button>
      {/if}
    </span>
  {/if}
</div>
