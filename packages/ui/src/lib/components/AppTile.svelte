<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { IconName, RailIconName, Tone } from '../platform/types.js';
  import Badge from './Badge.svelte';
  import Icon from './Icon.svelte';
  import Status from './Status.svelte';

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
    /** Live status tone + label (e.g. probe health). */
    statusTone?: Tone;
    statusLabel?: string;
    /** Optional badge pill next to the name. */
    badge?: string;
    selected?: boolean;
    oninspect?: () => void;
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
    statusTone,
    statusLabel,
    badge,
    selected = false,
    oninspect,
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
  $effect(() => {
    void image;
    broken = false;
  });
</script>

<div class={['u-app-tile', `is-${size}`, selected ? 'is-selected' : '', disabled ? 'is-disabled' : '', className].filter(Boolean).join(' ')}>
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
    <span class={['u-app-mark', image && !broken ? 'has-img' : ''].filter(Boolean).join(' ')} style:--h={h}>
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
        <span class="u-app-title-txt">{name}</span>
        {#if badge}<Badge tone="sky">{badge}</Badge>{/if}
        {#if external}<Icon name="arrow-up-right" size={12} class="u-app-ext" />{/if}
      </span>
      {#if description}<span class="u-app-desc">{description}</span>{/if}
      {#if meta || statusLabel}
        <span class="u-app-meta">
          {#if meta}<span>{meta}</span>{/if}
          {#if statusLabel}
            <Status tone={statusTone} quiet={!statusTone}>{statusLabel}</Status>
          {/if}
        </span>
      {/if}
    </span>
  </a>
  {#if onfavorite || oninspect || actions}
    <span class="u-app-tools">
      {@render actions?.()}
      {#if oninspect}
        <button
          type="button"
          class="u-app-star"
          aria-label="Inspect {name}"
          title="Details"
          onclick={(e) => {
            e.stopPropagation();
            oninspect();
          }}
        >
          <Icon name="info" size={14} />
        </button>
      {/if}
      {#if onfavorite}
        <button
          type="button"
          class={['u-app-star', favorite ? 'is-on' : ''].filter(Boolean).join(' ')}
          aria-pressed={favorite}
          aria-label={favorite ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
          onclick={(e) => {
            e.stopPropagation();
            onfavorite?.(!favorite);
          }}
        >
          <Icon name="star" size={14} weight={favorite ? 'bold' : 'regular'} />
        </button>
      {/if}
    </span>
  {/if}
</div>
