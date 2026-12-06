<script lang="ts">
  /**
   * Wi-Fi signal as UniFi draws it: four rising bars plus the value. Bars fill
   * by strength; only a poor link gets a colour (warning), good links stay ink.
   */
  interface Props {
    /** RSSI in dBm, e.g. -57. */
    dbm: number;
    /** Show the dBm value next to the bars. */
    value?: boolean;
  }

  let { dbm, value = true }: Props = $props();

  const level = $derived(dbm >= -55 ? 4 : dbm >= -65 ? 3 : dbm >= -75 ? 2 : 1);
  const word = $derived(['', 'Poor', 'Fair', 'Good', 'Excellent'][level]);
</script>

<span class={['u-signal', `is-l${level}`, level === 1 && 'is-poor'].filter(Boolean).join(' ')} title="{word} · {dbm} dBm">
  <svg viewBox="0 0 16 12" aria-hidden="true">
    {#each [0, 1, 2, 3] as i}
      <rect x={i * 4 + 0.5} y={9 - i * 3} width="3" height={3 + i * 3} rx="0.75" class:is-on={i < level} />
    {/each}
  </svg>
  {#if value}<span class="u-signal-val">{dbm} dBm</span>{/if}
  <span class="u-sr">{word} signal</span>
</span>
