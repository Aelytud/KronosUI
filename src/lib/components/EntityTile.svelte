<script lang="ts">
  import type { IconName, RailIconName, Tone } from '../platform/types.js';
  import Icon from './Icon.svelte';
  import Sparkline from './Sparkline.svelte';

  /**
   * A thing in a home or a lab: a light, a plug, a sensor, a scene. The icon
   * switches it, the tile opens its details, and a dimmable entity carries a
   * level bar to drag. When on, the tile takes the entity's colour, so a room
   * full of lights reads at a glance.
   */
  interface Props {
    name: string;
    icon: IconName | RailIconName;
    /** toggle: on/off. dimmer: on/off plus a level. sensor: read only. action: runs once (a scene). */
    kind?: 'toggle' | 'dimmer' | 'sensor' | 'action';
    on?: boolean;
    /** 0–100 for a dimmer. */
    level?: number;
    /** State text under the name; derived from on/level when unset. */
    state?: string;
    /** Area or group: "Living room". */
    area?: string;
    /** Hue 0–360 when on: warm white is about 38. Unset uses the accent. */
    hue?: number;
    /** For sensors: colours the state, e.g. warning when humidity is high. */
    tone?: Tone;
    /** For sensors: a small trend under the state. */
    trend?: number[];
    unavailable?: boolean;
    /** Running an action or waiting for the device to confirm. */
    busy?: boolean;
    ontoggle?: (on: boolean) => void;
    onlevel?: (level: number) => void;
    onaction?: () => void;
    /** Clicking the tile body opens details; without it the body toggles too. */
    onopen?: () => void;
    class?: string;
  }

  let {
    name,
    icon,
    kind = 'toggle',
    on = $bindable(false),
    level = $bindable(100),
    state: stateText,
    area,
    hue,
    tone,
    trend,
    unavailable = false,
    busy = false,
    ontoggle,
    onlevel,
    onaction,
    onopen,
    class: className = ''
  }: Props = $props();

  const switchable = $derived(kind === 'toggle' || kind === 'dimmer');
  const lit = $derived(!unavailable && ((switchable && on) || (kind === 'action' && busy)));
  const text = $derived(
    unavailable ? 'Unavailable' : (stateText ?? (kind === 'dimmer' ? (on ? `${Math.round(level)} %` : 'Off') : kind === 'toggle' ? (on ? 'On' : 'Off') : kind === 'action' ? (busy ? 'Running' : 'Run') : ''))
  );

  function toggle(): void {
    if (unavailable) return;
    if (kind === 'action') return onaction?.();
    if (!switchable) return onopen?.();
    on = !on;
    ontoggle?.(on);
  }
  function body(): void {
    if (onopen) onopen();
    else toggle();
  }

  // Level drag: pointer anywhere on the bar sets the level; arrows step by 5.
  let bar = $state<HTMLDivElement | null>(null);
  let dragging = $state(false);
  function setFrom(e: PointerEvent): void {
    if (!bar) return;
    const r = bar.getBoundingClientRect();
    const v = Math.round(Math.max(1, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
    level = v;
    if (!on) {
      on = true;
      ontoggle?.(true);
    }
  }
  function commit(): void {
    if (!dragging) return;
    dragging = false;
    onlevel?.(level);
  }
  function onBarKey(e: KeyboardEvent): void {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 5 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -5 : 0;
    if (!d) return;
    e.preventDefault();
    level = Math.max(1, Math.min(100, level + d));
    if (!on) {
      on = true;
      ontoggle?.(true);
    }
    onlevel?.(level);
  }
</script>

<div
  class={['u-entity', `is-${kind}`, lit && 'is-on', unavailable && 'is-unavailable', dragging && 'is-dragging', tone && `is-${tone}`, className].filter(Boolean).join(' ')}
  style:--ent-h={hue}
  style:--ent-level="{kind === 'dimmer' && on ? level : 0}%"
>
  <div class="u-entity-row">
    <button
      type="button"
      class="u-entity-icon"
      aria-label={kind === 'action' ? `Run ${name}` : switchable ? `Turn ${name} ${on ? 'off' : 'on'}` : name}
      aria-pressed={switchable ? on : undefined}
      disabled={unavailable}
      onclick={toggle}
    >
      {#if busy}
        <Icon name="spinner" size={20} class="u-spin" />
      {:else}
        <Icon name={icon as IconName} size={20} />
      {/if}
    </button>
    <button type="button" class="u-entity-body" onclick={body} disabled={unavailable && !onopen}>
      <span class="u-entity-name">{name}</span>
      <span class="u-entity-state">{text}{#if area}<span class="u-entity-area"> · {area}</span>{/if}</span>
    </button>
    {#if trend && trend.length > 1 && !unavailable}
      <span class="u-entity-trend"><Sparkline data={trend} width={64} height={24} label="{name} trend" {tone} /></span>
    {/if}
  </div>
  {#if kind === 'dimmer' && !unavailable}
    <div
      class="u-entity-level"
      bind:this={bar}
      role="slider"
      tabindex="0"
      aria-label="{name} brightness"
      aria-valuemin={1}
      aria-valuemax={100}
      aria-valuenow={Math.round(level)}
      onpointerdown={(e) => {
        dragging = true;
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
        setFrom(e);
      }}
      onpointermove={(e) => dragging && setFrom(e)}
      onpointerup={commit}
      onpointercancel={commit}
      onkeydown={onBarKey}
    >
      <span></span>
    </div>
  {/if}
</div>
