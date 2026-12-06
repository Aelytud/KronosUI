<script lang="ts">
  /**
   * The Kronos mark: a stack of layers, the way infrastructure is drawn.
   * The two built layers are solid, in two tones of the accent as in
   * Cloudflare's cloud; the layer underneath is still a plan, drawn as a
   * blueprint outline with its construction lines. Next to it the name in
   * bold capitals.
   */
  interface Props {
    size?: number;
    variant?: 'mark' | 'wordmark';
    label?: string;
    class?: string;
  }

  let { size = 22, variant = 'mark', label = 'Kronos', class: className = '' }: Props = $props();
</script>

<span class={['u-kronos-brand', className].filter(Boolean).join(' ')}>
  <svg
    class="u-logo"
    width={size}
    height={size}
    style:width="{size}px"
    style:height="{size}px"
    viewBox="0 0 24 24"
    fill="none"
    role="img"
    aria-label={label}
  >
    <!-- construction lines dropping from the built layers to the planned one -->
    <path class="u-logo-guide" d="M1.5 13.2V16.6M22.5 13.2V16.6M12 18.7V22.1" stroke="currentColor" stroke-width="1" stroke-dasharray="1.2 1.4" />
    <!-- planned layer: blueprint outline -->
    <path class="u-logo-plan" d="M1.5 16.6L12 22.1L22.5 16.6" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="2 1.6" />
    <!-- built layers -->
    <path class="u-logo-mid" d="M1.5 9.9L12 15.4L22.5 9.9V13.2L12 18.7L1.5 13.2Z" />
    <path class="u-logo-top" d="M12 1.6L22.5 7.1L12 12.6L1.5 7.1Z" />
  </svg>
  {#if variant === 'wordmark'}
    <span class="u-kronos-wordmark">{label}</span>
  {/if}
</span>

<style>
  .u-kronos-brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    color: var(--ink);
  }
  .u-logo {
    flex: none;
  }
  .u-logo-top {
    fill: var(--accent);
  }
  .u-logo-mid {
    fill: color-mix(in oklab, var(--accent) 55%, #ffd27a);
  }
  .u-logo-guide {
    opacity: 0.35;
  }
  .u-logo-plan {
    opacity: 0.7;
  }
  .u-logo-top,
  .u-logo-mid {
    transform-box: view-box;
    transition: transform 420ms var(--ease-spring, cubic-bezier(0.34, 1.56, 0.64, 1));
  }
  /* Hover lifts the built layers a touch, as if the next one is going in. */
  .u-kronos-brand:hover .u-logo-top,
  :global(a:hover) > .u-kronos-brand .u-logo-top {
    transform: translateY(-1.2px);
  }
  .u-kronos-brand:hover .u-logo-mid,
  :global(a:hover) > .u-kronos-brand .u-logo-mid {
    transform: translateY(-0.6px);
  }
  @media (prefers-reduced-motion: reduce) {
    .u-logo-top,
    .u-logo-mid {
      transition: none;
    }
  }
  .u-kronos-wordmark {
    font-family: var(--font-sans);
    font-weight: 750;
    font-size: 15px;
    line-height: 20px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink);
  }
</style>
