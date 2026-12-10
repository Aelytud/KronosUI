<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    solarW?: number;
    homeW?: number;
    gridImportW?: number;
    gridExportW?: number;
    batteryChargeW?: number;
    batteryDischargeW?: number;
    batterySocPct?: number | null;
    solarKwh?: number;
    homeKwh?: number;
    gridImportKwh?: number;
    gridExportKwh?: number;
    batteryChargedKwh?: number;
    batteryDischargedKwh?: number;
    hasBattery?: boolean;
    compact?: boolean;
    class?: string;
  }

  let {
    solarW = 0,
    homeW = 0,
    gridImportW = 0,
    gridExportW = 0,
    batteryChargeW = 0,
    batteryDischargeW = 0,
    batterySocPct = null,
    solarKwh = 0,
    homeKwh = 0,
    gridImportKwh = 0,
    gridExportKwh = 0,
    batteryChargedKwh = 0,
    batteryDischargedKwh = 0,
    hasBattery = true,
    compact = false,
    class: className = ''
  }: Props = $props();

  function formatPower(w: number): string {
    const abs = Math.abs(w);
    if (abs >= 1000) return `${(w / 1000).toFixed(2)} kW`;
    return `${Math.round(w)} W`;
  }

  function formatKwh(kwh: number): string {
    return `${kwh.toFixed(1)} kWh`;
  }

  const solarToHomeW = $derived(Math.min(solarW, homeW));
  const solarSurplusW = $derived(Math.max(0, solarW - solarToHomeW));
  const solarToBatteryW = $derived(hasBattery ? Math.min(solarSurplusW, batteryChargeW) : 0);
  const solarToGridW = $derived(Math.min(Math.max(0, solarSurplusW - solarToBatteryW), gridExportW));
  const netGridW = $derived(gridImportW > 0 ? gridImportW : -gridExportW);
</script>

<div class={['u-energy-flow', compact ? 'is-compact' : '', className].filter(Boolean).join(' ')}>
  <svg viewBox="0 0 560 320" class="u-energy-svg" aria-label="Energy distribution flow">
    <!-- Solar (top center 280,58) -> Home (right 472,164) -->
    <path
      d="M 316 80 C 378 92, 412 122, 434 150"
      class={['u-ef-path', solarToHomeW > 5 ? 'is-active is-solar' : ''].filter(Boolean).join(' ')}
    />
    <!-- Solar (top 280,58) -> Grid (left 88,164) when exporting -->
    <path
      d="M 244 80 C 182 92, 148 122, 126 150"
      class={['u-ef-path', solarToGridW > 5 ? 'is-active is-export' : ''].filter(Boolean).join(' ')}
    />
    <!-- Grid (left 88,164) -> Home (right 472,164) when importing -->
    <path
      d="M 134 164 L 426 164"
      class={['u-ef-path', gridImportW > 5 ? 'is-active is-import' : ''].filter(Boolean).join(' ')}
    />
    {#if hasBattery}
      <!-- Solar (top 280,58) -> Battery (bottom 280,262) -->
      <path
        d="M 280 96 L 280 222"
        class={['u-ef-path', solarToBatteryW > 5 ? 'is-active is-battery' : ''].filter(Boolean).join(' ')}
      />
      <!-- Battery (bottom 280,262) -> Home (right 472,164) -->
      <path
        d="M 316 244 C 378 232, 412 204, 434 178"
        class={['u-ef-path', batteryDischargeW > 5 ? 'is-active is-battery' : ''].filter(Boolean).join(' ')}
      />
    {/if}
  </svg>

  <div class="u-ef-node is-solar" style:left="50%" style:top="18%">
    <div class="u-ef-badge is-solar"><Icon name="sun" size={16} /></div>
    <div class="u-ef-meta">
      <span class="u-ef-title">Solar</span>
      <span class="u-ef-live u-num">{formatPower(solarW)}</span>
      {#if !compact}<span class="u-ef-sub u-num">{formatKwh(solarKwh)}</span>{/if}
    </div>
  </div>

  <div class="u-ef-node is-grid" style:left="16%" style:top="51%">
    <div class="u-ef-badge {gridExportW > 5 ? 'is-export' : 'is-import'}">
      <Icon name="zap" size={16} />
    </div>
    <div class="u-ef-meta">
      <span class="u-ef-title">Grid</span>
      <span class="u-ef-live u-num">
        {netGridW < -5 ? `-${formatPower(gridExportW)}` : formatPower(gridImportW)}
      </span>
      {#if !compact}
        <span class="u-ef-sub u-num">
          ↓ {formatKwh(gridImportKwh)} · ↑ {formatKwh(gridExportKwh)}
        </span>
      {/if}
    </div>
  </div>

  <div class="u-ef-node is-home" style:left="84%" style:top="51%">
    <div class="u-ef-badge is-home"><Icon name="plug" size={16} /></div>
    <div class="u-ef-meta">
      <span class="u-ef-title">Home</span>
      <span class="u-ef-live u-num">{formatPower(homeW)}</span>
      {#if !compact}<span class="u-ef-sub u-num">{formatKwh(homeKwh)}</span>{/if}
    </div>
  </div>

  {#if hasBattery}
    <div class="u-ef-node is-battery" style:left="50%" style:top="82%">
      <div class="u-ef-badge is-battery"><Icon name="battery" size={16} /></div>
      <div class="u-ef-meta">
        <span class="u-ef-title">
          Battery{#if batterySocPct !== null && batterySocPct !== undefined} · {Math.round(batterySocPct)}%{/if}
        </span>
        <span class="u-ef-live u-num">
          {batteryChargeW > 5
            ? `+${formatPower(batteryChargeW)}`
            : batteryDischargeW > 5
              ? `-${formatPower(batteryDischargeW)}`
              : '0 W'}
        </span>
        {#if !compact}
          <span class="u-ef-sub u-num">
            +{formatKwh(batteryChargedKwh)} / -{formatKwh(batteryDischargedKwh)}
          </span>
        {/if}
      </div>
    </div>
  {/if}
</div>
