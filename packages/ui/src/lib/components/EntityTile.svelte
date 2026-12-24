<script lang="ts">
  /*
   * One device or scene of a home as a big rounded tile. A switch toggles on tap, a level gets the
   * drag bar, a thermostat the stepper, a sensor reads out, an action runs once.
   */
  import type { IconName, RailIconName, Tone } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import LevelBar from './LevelBar.svelte';
  import Sparkline from './Sparkline.svelte';
  import TempStepper from './TempStepper.svelte';

  interface Props {
    name: string;
    icon: IconName | RailIconName;
    kind?: 'toggle' | 'level' | 'climate' | 'sensor' | 'action';
    on?: boolean;
    /** 0-100, for a level. */
    level?: number;
    /** Target and measured temperature, for a thermostat. */
    target?: number;
    current?: number | null;
    /** State or reading: "On", "21.4 °C". Derived for switches, levels and thermostats. */
    state?: string;
    /** Room or group, under the name. */
    area?: string;
    /** Hue 0-360 while on; unset is warm white. */
    hue?: number | null;
    /** Colours the reading of a sensor. */
    tone?: Tone;
    /** Small trend under the reading of a sensor. */
    trend?: number[];
    unavailable?: boolean;
    /** Waiting for the device, or running the action. */
    busy?: boolean;
    /** Fill the space it is given instead of a fixed minimum. */
    fill?: boolean;
    /** Same parts, less padding and smaller controls. */
    compact?: boolean;
    ontoggle?: (on: boolean) => void;
    onlevel?: (level: number) => void;
    ontarget?: (target: number) => void;
    onaction?: () => void;
  }
  let { name, icon, kind = 'toggle', on = $bindable(false), level = $bindable(100), target = $bindable(20), current = null, state: text, area = '', hue = null, tone, trend, unavailable = false, busy = false, fill = false, compact = false, ontoggle, onlevel, ontarget, onaction }: Props = $props();

  const wide = $derived(kind === 'level' || kind === 'climate');
  const iconSize = $derived(compact ? 18 : 22);
  const say = $derived(
    text ?? (unavailable ? 'Unavailable' : kind === 'level' ? (on ? `${level} %` : 'Off') : kind === 'climate' ? `now ${current?.toFixed(1) ?? '?'}°` : kind === 'action' ? '' : on ? 'On' : 'Off')
  );

  function flip(): void {
    if (kind === 'action') return onaction?.();
    on = !on;
    ontoggle?.(on);
  }
  function setLevel(v: number): void {
    level = v;
    on = v > 0;
    onlevel?.(v);
  }
  function setTarget(v: number): void {
    target = v;
    ontarget?.(v);
  }
</script>

{#snippet glyph()}{#if busy}<Icon name="spinner" size={iconSize} class="u-spin" />{:else}<Icon name={icon} size={iconSize} />{/if}{/snippet}

{#if wide}
  <div class="u-tile is-wide" class:is-compact={compact} class:is-on={on} class:is-fill={fill} class:is-off-line={unavailable} style:--hue={hue}>
    <div class="u-tile-head">
      {#if kind === 'level'}
        <button type="button" class="u-tile-ic" aria-label="{on ? 'Turn off' : 'Turn on'} {name}" aria-pressed={on} onclick={flip}>{@render glyph()}</button>
      {:else}
        <span class="u-tile-ic is-heat" class:is-on={on}>{@render glyph()}</span>
      {/if}
      <span class="u-tile-name"><strong>{name}</strong><em>{[area, say].filter(Boolean).join(', ')}</em></span>
    </div>
    <div class="u-tile-ctl">
      {#if kind === 'level'}<LevelBar value={on ? level : 0} label="{name} level" onchange={setLevel} height={compact ? 36 : fill ? undefined : 56} />{:else}<TempStepper {target} {current} onchange={setTarget} size={compact ? 40 : 64} />{/if}
    </div>
  </div>
{:else if kind === 'sensor'}
  <div class="u-tile is-read" class:is-compact={compact} class:is-fill={fill} class:is-warn={tone === 'warning'} class:is-bad={tone === 'danger'} class:is-off-line={unavailable}>
    <span class="u-tile-ic">{@render glyph()}</span>
    <span class="u-tile-name"><strong>{name}</strong>{#if area}<em>{area}</em>{/if}</span>
    <span class="u-tile-reading">{say}</span>
    {#if trend?.length}<span class="u-tile-trend"><Sparkline data={trend} width={140} height={24} label="{name} trend" {tone} /></span>{/if}
  </div>
{:else}
  <button type="button" class="u-tile" class:is-compact={compact} class:is-on={on} class:is-fill={fill} class:is-off-line={unavailable} style:--hue={hue} aria-pressed={kind === 'toggle' ? on : undefined} aria-busy={busy || undefined} onclick={flip}>
    <span class="u-tile-ic">{@render glyph()}</span>
    <span class="u-tile-name"><strong>{name}</strong>{#if area}<em>{area}</em>{/if}</span>
    {#if say}<span class="u-tile-state">{say}</span>{/if}
  </button>
{/if}
