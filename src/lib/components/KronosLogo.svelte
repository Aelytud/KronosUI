<script lang="ts">
  interface Props {
    size?: number;
    variant?: 'mark' | 'wordmark';
    label?: string;
    class?: string;
  }

  let {
    size = 22,
    variant = 'mark',
    label = 'Kronos',
    class: className = ''
  }: Props = $props();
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
    <!-- Precision chamfered bezel open at 12 o'clock -->
    <path
      d="M15.5 3.5H17.8L20.5 6.2V17.8L17.8 20.5H6.2L3.5 17.8V6.2L6.2 3.5H8.5"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="square"
      stroke-linejoin="miter"
    />
    <!-- 12 o'clock accent index bar -->
    <rect x="10.75" y="2.25" width="2.5" height="2.5" rx="0.5" fill="var(--accent)" />
    <!-- Bold geometric K arms -->
    <path
      d="M8.5 7.5V16.5"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="square"
    />
    <path
      d="M15.75 7.75L10.75 12L16 16.5"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="square"
      stroke-linejoin="miter"
    />
  </svg>
  {#if variant === 'wordmark'}
    <span class="u-kronos-wordmark">{label}</span>
  {/if}
</span>

<style>
  .u-kronos-brand {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--ink);
  }

  .u-kronos-wordmark {
    font-family: var(--font-sans);
    font-weight: 600;
    font-size: 16px;
    line-height: 20px;
    letter-spacing: -0.035em;
    color: var(--ink);
  }
</style>
