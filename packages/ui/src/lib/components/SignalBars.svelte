<script lang="ts">
  /**
   * Four rising signal bars plus optional reading. Accepts RSSI in dBm,
   * Zigbee LQI (0-255), or an explicit 0-4 level.
   */
  interface Props {
    /** RSSI in dBm, e.g. -57. */
    dbm?: number;
    /** Zigbee / mesh Link Quality Indicator (0..255). */
    lqi?: number | null;
    /** Explicit signal level (0..4). */
    level?: 0 | 1 | 2 | 3 | 4;
    /** Show the value/label next to the bars. */
    value?: boolean;
    /** Custom display text next to the bars. */
    label?: string;
  }

  let { dbm, lqi, level: explicitLevel, value = true, label }: Props = $props();

  const level = $derived.by(() => {
    if (explicitLevel !== undefined) return explicitLevel;
    if (typeof dbm === 'number') return dbm >= -55 ? 4 : dbm >= -65 ? 3 : dbm >= -75 ? 2 : 1;
    if (typeof lqi === 'number') return lqi >= 180 ? 4 : lqi >= 130 ? 3 : lqi >= 80 ? 2 : lqi > 0 ? 1 : 0;
    return 0;
  });

  const word = $derived(['Unknown', 'Weak', 'Fair', 'Good', 'Excellent'][level]);
  const reading = $derived(
    label ??
      (typeof dbm === 'number'
        ? `${dbm} dBm`
        : typeof lqi === 'number'
          ? `LQI ${lqi}`
          : word)
  );
  const titleText = $derived(
    typeof dbm === 'number'
      ? `${word} · ${dbm} dBm`
      : typeof lqi === 'number'
        ? `${word} (${lqi})`
        : word
  );
</script>

<span class={['u-signal', `is-l${level}`, level === 1 && 'is-poor'].filter(Boolean).join(' ')} title={titleText}>
  <svg viewBox="0 0 16 12" aria-hidden="true">
    {#each [0, 1, 2, 3] as i}
      <rect x={i * 4 + 0.5} y={9 - i * 3} width="3" height={3 + i * 3} rx="0.75" class:is-on={i < level} />
    {/each}
  </svg>
  {#if value}<span class="u-signal-val">{reading}</span>{/if}
  <span class="u-sr">{word} signal</span>
</span>
