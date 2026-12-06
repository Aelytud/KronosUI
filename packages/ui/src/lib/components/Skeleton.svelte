<script lang="ts">
  interface Props {
    shape?: 'text' | 'block' | 'circle';
    lines?: number;
    width?: number | string;
    height?: number | string;
    class?: string;
  }

  let {
    shape = 'text',
    lines = 1,
    width,
    height,
    class: className = ''
  }: Props = $props();

  function toCssSize(v: number | string | undefined): string | undefined {
    if (v === undefined) return undefined;
    return typeof v === 'number' ? `${v}px` : v;
  }

  const w = $derived(toCssSize(width));
  const h = $derived(toCssSize(height));
</script>

{#if shape === 'text' && lines > 1}
  <span class={['u-skel-lines', className].filter(Boolean).join(' ')} aria-hidden="true">
    {#each Array.from({ length: lines }) as _, idx}
      <span
        class="u-skel is-text"
        style:width={idx === lines - 1 ? '68%' : (w ?? '100%')}
      ></span>
    {/each}
  </span>
{:else}
  <span
    aria-hidden="true"
    class={['u-skel', `is-${shape}`, className].filter(Boolean).join(' ')}
    style:width={w ?? (shape === 'circle' ? '32px' : '100%')}
    style:height={h ?? (shape === 'circle' ? '32px' : undefined)}
  ></span>
{/if}
