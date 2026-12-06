<script lang="ts" module>
  import type { Tone } from '../platform/types.js';

  export interface PortItem {
    idx: number;
    /** What is plugged in, or the port's name. */
    label?: string;
    up: boolean;
    /** Link speed in Mbps; shown in the tooltip. */
    speed?: number;
    /** Watts drawn over PoE; null or undefined when the port has no PoE. */
    poe?: number | null;
    /** Only for state: a port that should be up but is not. */
    tone?: Tone;
    disabled?: boolean;
  }
</script>

<script lang="ts">
  import Icon from './Icon.svelte';
  import Tooltip from './Tooltip.svelte';

  /**
   * The front panel of a switch: odd ports on top, even below, like the
   * hardware. A linked port is filled, an empty one outlined; PoE draw is
   * a line under the port. Colour only when a port is in trouble.
   */
  interface Props {
    ports: PortItem[];
    selected?: number | null;
    label: string;
    onselect?: (idx: number) => void;
  }

  let { ports, selected = null, label, onselect }: Props = $props();

  // Odd port on top, even below, in columns that wrap into banks when
  // the panel is narrower than the switch.
  const pairs = $derived.by(() => {
    const out: PortItem[][] = [];
    for (const p of ports) {
      if (p.idx % 2 === 1) out.push([p]);
      else (out[out.length - 1] ?? out[out.push([]) - 1]!).push(p);
    }
    return out;
  });
  // Six columns (twelve ports) per bank, as on the hardware.
  const banks = $derived.by(() => {
    const out: PortItem[][][] = [];
    pairs.forEach((pair, i) => {
      if (i % 6 === 0) out.push([]);
      out[out.length - 1]!.push(pair);
    });
    return out;
  });

  // UniFi port LEDs: blue for 10 GbE and up, green for 1–2.5 GbE, amber below.
  function speedClass(p: PortItem): string {
    if (!p.up || p.disabled || !p.speed) return '';
    return p.speed >= 10_000 ? 'is-10g' : p.speed >= 1000 ? 'is-1g' : 'is-slow';
  }
  const speeds = $derived(new Set(ports.map(speedClass).filter(Boolean)));
  const hasPoe = $derived(ports.some((p) => p.poe));
  const upCount = $derived(ports.filter((p) => p.up && !p.disabled).length);

  function speedText(mbps?: number): string {
    if (!mbps) return 'no link';
    return mbps >= 1000 ? `${mbps / 1000} GbE` : `${mbps} Mbps`;
  }

  function tip(p: PortItem): string {
    const parts = [`Port ${p.idx}`];
    if (p.label) parts.push(p.label);
    parts.push(p.disabled ? 'disabled' : p.up ? speedText(p.speed) : 'no link');
    if (p.poe) parts.push(`PoE ${p.poe.toFixed(1)} W`);
    return parts.join(' · ');
  }

  function move(e: KeyboardEvent, idx: number): void {
    const keys: Record<string, number> = { ArrowRight: 2, ArrowLeft: -2, ArrowDown: 1, ArrowUp: -1 };
    const d = keys[e.key];
    if (d === undefined) return;
    const next = ports.find((p) => p.idx === idx + d);
    if (!next) return;
    e.preventDefault();
    onselect?.(next.idx);
    (e.currentTarget as HTMLElement)
      .closest('.u-portmap')
      ?.querySelector<HTMLElement>(`[data-port="${next.idx}"]`)
      ?.focus();
  }
</script>

<div class="u-portmap-wrap">
<div class="u-portmap" role="listbox" aria-label={label}>
  {#each banks as bank}
    <div class="u-portmap-bank">
      {#each bank as pair}
        <div class="u-portmap-pair">
          {#each pair as p (p.idx)}
            <Tooltip label={tip(p)}>
              <button
                type="button"
                role="option"
                aria-selected={selected === p.idx}
                data-port={p.idx}
                class={[
                  'u-port',
                  p.up && !p.disabled ? 'is-up' : '',
                  speedClass(p),
                  p.disabled ? 'is-disabled' : '',
                  p.tone ? `is-${p.tone}` : '',
                  selected === p.idx ? 'is-selected' : ''
                ]
                  .filter(Boolean)
                  .join(' ')}
                onclick={() => onselect?.(p.idx)}
                onkeydown={(e) => move(e, p.idx)}
              >
                <span class="u-port-led" aria-hidden="true"></span>
                <span class="u-port-num">{p.idx}</span>
                {#if p.poe}
                  <Icon name="zap" size={10} class="u-port-poe" />
                {/if}
              </button>
            </Tooltip>
          {/each}
        </div>
      {/each}
    </div>
  {/each}
</div>
<div class="u-portmap-legend">
  <span>{upCount} of {ports.length} linked</span>
  {#if speeds.has('is-10g')}<span><i class="u-port-key is-10g"></i>10 GbE</span>{/if}
  {#if speeds.has('is-1g')}<span><i class="u-port-key is-1g"></i>1 GbE</span>{/if}
  {#if speeds.has('is-slow')}<span><i class="u-port-key is-slow"></i>100 Mbps</span>{/if}
  {#if hasPoe}<span><Icon name="zap" size={12} class="u-port-legend-poe" />PoE</span>{/if}
</div>
</div>
