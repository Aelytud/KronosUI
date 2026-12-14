<script lang="ts">
  import type { BrandIcon } from '../brand/match.js';
  import BrandMark from './BrandMark.svelte';
  import type { Snippet } from 'svelte';
  import type { IconName, RailIconName, Tone } from '../platform/types.js';
  import Badge from './Badge.svelte';
  import Icon from './Icon.svelte';
  import Status from './Status.svelte';

  /**
   * An app in a launcher: its mark, name and one line about it. The whole
   * tile opens the app; a star pins it to favourites. Without a logo or an
   * image the mark is a plain line icon: letters are not a logo.
   */
  interface Props {
    name: string;
    description?: string;
    href?: string;
    /** Logo URL; falls back to the generated mark. */
    image?: string;
    /** Logo from the brand icon pack (see matchBrandIcon); wins over icon and letters. */
    brand?: BrandIcon | null;
    /** Or an icon from the set (default: a window). */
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
    brand = null,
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

  const h = $derived(hue ?? [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7));
  let broken = $state(false);
  $effect(() => {
    void image;
    broken = false;
  });
</script>

<div class={['u-app-tile', `is-${size}`, selected ? 'is-selected' : '', disabled ? 'is-disabled' : '', className].filter(Boolean).join(' ')}>
  <!-- A link when it goes somewhere, a button when the page handles the click. -->
  <svelte:element
    this={href ? 'a' : 'button'}
    class="u-app-tile-main"
    href={href && !disabled ? href : undefined}
    type={href ? undefined : 'button'}
    target={href && external ? '_blank' : undefined}
    rel={href && external ? 'noopener noreferrer' : undefined}
    aria-disabled={disabled || undefined}
    role={href && disabled ? 'link' : undefined}
    onclick={(e: MouseEvent) => {
      if (disabled) e.preventDefault();
      else onclick?.(e);
    }}
  >
    <span class={['u-app-mark', brand ? 'has-logo' : '', image && !broken && !brand ? 'has-img' : ''].filter(Boolean).join(' ')} style:--h={h}>
      {#if brand}
        <BrandMark icon={brand} size={size === 'lg' ? 26 : 22} />
      {:else if image && !broken}
        <img src={image} alt="" loading="lazy" onerror={() => (broken = true)} />
      {:else if icon}
        <Icon name={icon as IconName} size={size === 'lg' ? 24 : 20} />
      {:else}
        <Icon name="window" size={size === 'lg' ? 24 : 20} />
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
  </svelte:element>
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
