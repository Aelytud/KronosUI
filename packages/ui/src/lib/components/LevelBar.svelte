<script lang="ts">
  /*
   * A level (brightness, volume, blinds) as a wide bar. Drag anywhere to move the level by as much as you move (it does not
   * jump to the finger); a tap without moving sets the level where you tapped. The new level holds
   * until the device reports it, so the bar never snaps back while the command is on its way.
   * Arrow keys step 10 %, Home/End go to 0/100.
   */
  interface Props {
    /** 0-100. */
    value: number;
    /** What the bar changes, for screen readers: "Desk lamp brightness". */
    label: string;
    onchange?: (value: number) => void;
    /** Fixed height; without one the bar fills its parent and turns vertical when taller than wide. */
    height?: number;
  }
  let { value, label, onchange, height }: Props = $props();

  let box = $state<HTMLElement>();
  let vertical = $state(false);
  $effect(() => {
    if (!box || height !== undefined) return;
    const ro = new ResizeObserver(([e]) => {
      const r = e!.contentRect;
      // Beside other things the bar only gets a row, however tall the parent is.
      vertical = r.height > 110 && r.height > r.width * 0.5 && (e!.target as Element).childElementCount === 1;
    });
    ro.observe(box.parentElement ?? box);
    return () => ro.disconnect();
  });

  const actual = $derived(value);
  /** Level the user chose that the device has not confirmed yet. */
  let pending = $state<number | null>(null);
  let pendingTimer: ReturnType<typeof setTimeout> | undefined;
  let drag = $state<{ id: number; x: number; y: number; from: number; moved: boolean; width: number; height: number; left: number; bottom: number } | null>(null);
  let live = $state<number | null>(null);
  const level = $derived(live ?? pending ?? actual);

  $effect(() => {
    // The device caught up: let go of our own value.
    if (pending !== null && Math.abs(actual - pending) <= 1) pending = null;
  });

  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

  function commit(v: number): void {
    pending = v;
    clearTimeout(pendingTimer);
    // If the device never confirms (unreachable), show its real state again after a while.
    pendingTimer = setTimeout(() => (pending = null), 4000);
    onchange?.(v);
  }

  function down(ev: PointerEvent): void {
    if (ev.button !== 0) return;
    ev.stopPropagation();
    const el = ev.currentTarget as HTMLElement;
    el.setPointerCapture(ev.pointerId);
    const r = el.getBoundingClientRect();
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, from: level, moved: false, width: r.width, height: r.height, left: r.left, bottom: r.bottom };
  }
  function move(ev: PointerEvent): void {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = vertical ? drag.y - ev.clientY : ev.clientX - drag.x;
    if (!drag.moved && Math.abs(d) < 4) return;
    drag.moved = true;
    const next = clamp(drag.from + (d / (vertical ? drag.height : drag.width)) * 100);
    if ((next === 0 || next === 100) && live !== next) navigator.vibrate?.(6);
    live = next;
  }
  function up(ev: PointerEvent): void {
    if (!drag || ev.pointerId !== drag.id) return;
    const v = drag.moved ? (live ?? level) : clamp(vertical ? ((drag.bottom - ev.clientY) / drag.height) * 100 : ((ev.clientX - drag.left) / drag.width) * 100);
    drag = null;
    live = null;
    if (v !== actual) commit(v);
  }
  function cancel(): void {
    drag = null;
    live = null;
  }
  function key(ev: KeyboardEvent): void {
    const k = ev.key;
    const next = k === 'ArrowRight' || k === 'ArrowUp' ? level + 10 : k === 'ArrowLeft' || k === 'ArrowDown' ? level - 10 : k === 'Home' ? 0 : k === 'End' ? 100 : null;
    if (next === null) return;
    ev.preventDefault();
    commit(clamp(next));
  }
</script>

<div
  bind:this={box}
  class="u-level"
  class:is-vert={vertical}
  class:is-flex={height === undefined}
  class:is-drag={drag?.moved}
  class:is-off={level === 0}
  class:is-low={level < 14}
  style:height={height !== undefined ? `${height}px` : undefined}
  role="slider"
  tabindex="0"
  aria-label={label}
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={level}
  aria-valuetext="{level} %"
  aria-orientation={vertical ? 'vertical' : 'horizontal'}
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={cancel}
  onlostpointercapture={cancel}
  onclick={(e) => e.stopPropagation()}
  onkeydown={key}
>
  <span class="u-level-fill" style:transform={vertical ? `translateY(${100 - level}%)` : `translateX(${level - 100}%)`}><span class="u-level-grip"></span></span>
  <span class="u-level-val" aria-hidden="true">{level} %</span>
</div>
