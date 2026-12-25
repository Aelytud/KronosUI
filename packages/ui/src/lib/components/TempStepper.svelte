<script lang="ts">
  /*
   * A thermostat: colder, the target, warmer. Taps add up on the spot and go out together once
   * you stop (so five quick taps are one command, not five), holding a button keeps stepping,
   * the number rolls the way it moves and the tile warms or cools a little to show the direction.
   * Under the number a short scale shows where the room is and where it is heading.
   */
  import Icon from './Icon.svelte';
  import { fly } from 'svelte/transition';

  interface Props {
    target: number;
    /** The measured temperature; null while unknown. */
    current?: number | null;
    min?: number;
    max?: number;
    /** Diameter of the two buttons. */
    size?: number;
    /** The device can cool. Without it a target below the room only says how warm it is. */
    cools?: boolean;
    onchange?: (target: number) => void;
  }
  let { target: actual, current = null, min = 5, max = 30, size = 64, cools = false, onchange }: Props = $props();

  let pending = $state<number | null>(null);
  const target = $derived(pending ?? actual);
  let dir = $state(0);

  let sendTimer: ReturnType<typeof setTimeout> | undefined;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let clearTimer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    if (pending !== null && Math.abs(actual - pending) < 0.01) pending = null;
  });

  function nudge(d: number): void {
    const next = Math.max(min, Math.min(max, Math.round((target + d) * 2) / 2));
    if (next === target) {
      navigator.vibrate?.([4, 40, 4]);
      return;
    }
    dir = Math.sign(d);
    pending = next;
    navigator.vibrate?.(4);
    clearTimeout(sendTimer);
    sendTimer = setTimeout(() => {
      onchange?.(next);
      clearTimeout(clearTimer);
      clearTimer = setTimeout(() => {
        pending = null;
        dir = 0;
      }, 4000);
    }, 600);
  }

  function press(d: number, ev: PointerEvent): void {
    if (ev.button !== 0) return;
    ev.preventDefault();
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    nudge(d);
    let delay = 420;
    const again = () => {
      nudge(d);
      delay = Math.max(90, delay * 0.75);
      holdTimer = setTimeout(again, delay);
    };
    holdTimer = setTimeout(again, delay);
  }
  function release(): void {
    clearTimeout(holdTimer);
  }
  function key(d: number, ev: KeyboardEvent): void {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      nudge(d);
    }
  }

  const pos = (t: number) => ((t - min) / (max - min)) * 100;
  const heating = $derived(current !== null && target > current + 0.2);
  const isBelow = $derived(current !== null && target < current - 0.2);
  const cooling = $derived(cools && isBelow);
</script>

<div class="u-tstep" class:is-up={dir > 0} class:is-down={dir < 0} style:--btn="{size}px">
  <button type="button" class="u-tstep-btn" aria-label="Colder" onpointerdown={(e) => press(-0.5, e)} onpointerup={release} onpointercancel={release} onlostpointercapture={release} onkeydown={(e) => key(-0.5, e)}>
    <Icon name="minus" size={Math.round(size * 0.36)} />
  </button>

  <div class="u-tstep-mid">
    <output class="u-tstep-val" aria-live="polite">
      {#key target}
        <span class="u-tstep-num" in:fly={{ y: dir * -14, duration: 220 }} out:fly={{ y: dir * 14, duration: 160 }}>{target.toFixed(1)}</span>
      {/key}<span class="u-tstep-deg">°</span>
    </output>
    {#if current !== null}
      <div class="u-tstep-scale" aria-hidden="true">
        <span class="u-tstep-span" class:is-heat={heating} class:is-cool={cooling} style:left="{Math.min(pos(current), pos(target))}%" style:width="{Math.abs(pos(target) - pos(current))}%"></span>
        <span class="u-tstep-now" style:left="{pos(current)}%"></span>
        <span class="u-tstep-tgt" style:left="{pos(target)}%"></span>
      </div>
      <span class="u-tstep-say">{heating ? `Heating from ${current.toFixed(1)}°` : cooling ? `Cooling from ${current.toFixed(1)}°` : isBelow ? `Now ${current.toFixed(1)}°` : `Holding ${current.toFixed(1)}°`}</span>
    {/if}
  </div>

  <button type="button" class="u-tstep-btn" aria-label="Warmer" onpointerdown={(e) => press(0.5, e)} onpointerup={release} onpointercancel={release} onlostpointercapture={release} onkeydown={(e) => key(0.5, e)}>
    <Icon name="plus" size={Math.round(size * 0.36)} />
  </button>
</div>
