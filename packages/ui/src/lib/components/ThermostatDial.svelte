<script lang="ts">
  import Icon from './Icon.svelte';

  /**
   * Set a target temperature by dragging the handle around the dial, with
   * the arrow keys, or with − and +. The current reading sits under the
   * target; the arc fills to the target, warm when heating and cool when
   * cooling, and a tick marks the current reading.
   */
  interface Props {
    target: number;
    /** The measured temperature; null while unknown. */
    current?: number | null;
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
    mode?: 'heat' | 'cool' | 'auto' | 'off';
    /** What the device is doing now: "Heating", "Idle". */
    action?: string;
    size?: number;
    label?: string;
    onchange?: (target: number) => void;
    class?: string;
  }

  let {
    target = $bindable(),
    current = null,
    min = 7,
    max = 30,
    step = 0.5,
    unit = '°C',
    mode = 'heat',
    action,
    size = 240,
    label = 'Target temperature',
    onchange,
    class: className = ''
  }: Props = $props();

  const R = 44;
  const SWEEP = 270;
  const C = 2 * Math.PI * R;
  const ARC = (C * SWEEP) / 360;
  const frac = (v: number) => Math.max(0, Math.min(1, (v - min) / (max - min)));
  const off = $derived(mode === 'off');

  // The arc fills up to the target; the current reading is a tick on the track.
  const from = 0;
  const to = $derived(off ? 0 : frac(target));
  const handle = $derived.by(() => {
    const a = ((135 + frac(target) * SWEEP) * Math.PI) / 180;
    return { x: 50 + R * Math.cos(a), y: 50 + R * Math.sin(a) };
  });
  const currentMark = $derived.by(() => {
    if (current === null) return null;
    const a = ((135 + frac(current) * SWEEP) * Math.PI) / 180;
    return { x1: 50 + (R - 5) * Math.cos(a), y1: 50 + (R - 5) * Math.sin(a), x2: 50 + (R + 5) * Math.cos(a), y2: 50 + (R + 5) * Math.sin(a) };
  });

  function set(v: number): void {
    const next = Math.round(Math.max(min, Math.min(max, v)) / step) * step;
    if (next === target) return;
    target = next;
    onchange?.(next);
  }

  let svg = $state<SVGSVGElement | null>(null);
  let dragging = $state(false);
  function fromPointer(e: PointerEvent): void {
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    let deg = (Math.atan2(y, x) * 180) / Math.PI - 135;
    while (deg < 0) deg += 360;
    // The 90° gap at the bottom snaps to the closer end.
    if (deg > SWEEP) deg = deg > SWEEP + 45 ? 0 : SWEEP;
    set(min + (deg / SWEEP) * (max - min));
  }
  function onDown(e: PointerEvent): void {
    if (off) return;
    dragging = true;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    fromPointer(e);
  }
  function onKey(e: KeyboardEvent): void {
    if (off) return;
    const d = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: 1, PageDown: -1 }[e.key];
    if (d !== undefined) {
      e.preventDefault();
      set(target + d);
    } else if (e.key === 'Home') set(min);
    else if (e.key === 'End') set(max);
  }
  const fmt = (v: number) => (step < 1 ? v.toFixed(1) : String(Math.round(v)));
</script>

<div
  class={['u-thermo', `is-${mode}`, dragging ? 'is-dragging' : '', className].filter(Boolean).join(' ')}
  style:--size="{size}px"
>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <svg
    bind:this={svg}
    viewBox="0 0 100 100"
    role="slider"
    tabindex={off ? -1 : 0}
    aria-label={label}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuenow={target}
    aria-valuetext="{fmt(target)} {unit}"
    aria-disabled={off || undefined}
    onpointerdown={onDown}
    onpointermove={(e) => dragging && fromPointer(e)}
    onpointerup={() => (dragging = false)}
    onpointercancel={() => (dragging = false)}
    onkeydown={onKey}
  >
    <circle class="u-thermo-track" cx="50" cy="50" r={R} stroke-dasharray="{ARC} {C}" transform="rotate(135 50 50)" />
    {#if !off}
    <circle
      class="u-thermo-arc"
      cx="50"
      cy="50"
      r={R}
      stroke-dasharray="{Math.max(0.01, ARC * (to - from))} {C}"
      stroke-dashoffset={-ARC * from}
      transform="rotate(135 50 50)"
    />
    {/if}
    {#if currentMark && !off}
      <line class="u-thermo-now" x1={currentMark.x1} y1={currentMark.y1} x2={currentMark.x2} y2={currentMark.y2} />
    {/if}
    {#if !off}
      <circle class="u-thermo-handle" cx={handle.x} cy={handle.y} r="4.2" />
    {/if}
  </svg>
  <div class="u-thermo-text">
    <span class="u-thermo-action">{off ? '\u00a0' : (action ?? (mode === 'heat' ? 'Heat' : mode === 'cool' ? 'Cool' : 'Auto'))}</span>
    <span class="u-thermo-target">{#if off}Off{:else}{fmt(target)}<span class="u-thermo-unit">{unit}</span>{/if}</span>
    {#if current !== null}
      <span class="u-thermo-current"><Icon name="thermometer" size={14} /> {fmt(current)} {unit}</span>
    {/if}
  </div>
  <div class="u-thermo-steps">
    <button type="button" aria-label="Lower by {step}" disabled={off || target <= min} onclick={() => set(target - step)}><Icon name="minus" size={16} /></button>
    <button type="button" aria-label="Raise by {step}" disabled={off || target >= max} onclick={() => set(target + step)}><Icon name="plus" size={16} /></button>
  </div>
</div>
