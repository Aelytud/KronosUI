<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    value?: Date | null;
    range?: [Date | null, Date | null];
    today?: Date;
    min?: Date;
    max?: Date;
    offset?: number;
    hidePrev?: boolean;
    hideNext?: boolean;
    /** For reading only: the days are no buttons. */
    readonly?: boolean;
    /** As wide as its place. */
    wide?: boolean;
    onpick?: (date: Date) => void;
    onhover?: (date: Date | null) => void;
  }

  let {
    value = null,
    range,
    today = new Date(),
    min,
    max,
    offset = 0,
    hidePrev = false,
    hideNext = false,
    readonly = false,
    wide = false,
    onpick,
    onhover
  }: Props = $props();

  let monthShift = $state(0);

  const baseAnchor = $derived(value ?? range?.[0] ?? today);
  const viewDate = $derived(
    new Date(baseAnchor.getFullYear(), baseAnchor.getMonth() + offset + monthShift, 1)
  );

  const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December'
  ];

  function sameDay(a: Date | null | undefined, b: Date | null | undefined): boolean {
    if (!a || !b) return false;
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  function dayKey(d: Date): number {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  const cells = $derived.by(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list: Array<Date | null> = [];
    for (let i = 0; i < startOffset; i += 1) list.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      list.push(new Date(year, month, d));
    }
    return list;
  });

  function isDisabled(d: Date): boolean {
    const t = dayKey(d);
    if (min && t < dayKey(min)) return true;
    if (max && t > dayKey(max)) return true;
    return false;
  }

  function rangeMeta(d: Date): { inRange: boolean; start: boolean; end: boolean; selected: boolean } {
    if (!range) {
      return { inRange: false, start: false, end: false, selected: sameDay(d, value) };
    }
    const [a, b] = range;
    if (!a) return { inRange: false, start: false, end: false, selected: false };
    if (!b) {
      return { inRange: false, start: true, end: true, selected: sameDay(d, a) };
    }
    const lo = Math.min(dayKey(a), dayKey(b));
    const hi = Math.max(dayKey(a), dayKey(b));
    const cur = dayKey(d);
    const start = cur === lo;
    const end = cur === hi;
    return {
      inRange: cur > lo && cur < hi,
      start,
      end,
      selected: start || end
    };
  }
</script>

<div class={['u-cal', wide ? 'is-wide' : '', readonly ? 'is-readonly' : ''].filter(Boolean).join(' ')}>
  <div class="u-cal-head">
    {#if hidePrev}
      <span class="u-cal-nav-ph"></span>
    {:else}
      <button
        type="button"
        class="u-cal-nav"
        aria-label="Previous month"
        onclick={() => (monthShift -= 1)}
      >
        <Icon name="chevron" class="rotate-180" />
      </button>
    {/if}

    <span class="u-cal-title">
      {MONTHS[viewDate.getMonth()]} {viewDate.getFullYear()}
    </span>

    {#if hideNext}
      <span class="u-cal-nav-ph"></span>
    {:else}
      <button
        type="button"
        class="u-cal-nav"
        aria-label="Next month"
        onclick={() => (monthShift += 1)}
      >
        <Icon name="chevron" />
      </button>
    {/if}
  </div>

  <div class="u-cal-grid">
    {#each WEEKDAYS as wd}
      <span class="u-cal-wd">{wd}</span>
    {/each}
    {#each cells as cell}
      {#if cell === null}
        <span></span>
      {:else}
        {@const wd = (cell.getDay() + 6) % 7}
        {@const meta = rangeMeta(cell)}
        {@const look = [
          'u-cal-day',
          wd >= 5 ? 'is-weekend' : '',
          sameDay(cell, today) ? 'is-today' : '',
          meta.inRange ? 'is-in-range' : '',
          meta.selected ? 'is-selected' : '',
          meta.start ? 'is-start' : '',
          meta.end ? 'is-end' : ''
        ]
          .filter(Boolean)
          .join(' ')}
        {#if readonly}
          <span class={look} aria-current={sameDay(cell, today) ? 'date' : undefined}>{cell.getDate()}</span>
        {:else}
          <button type="button" disabled={isDisabled(cell)} class={look} onmouseenter={() => onhover?.(cell)} onclick={() => onpick?.(cell)}>
            {cell.getDate()}
          </button>
        {/if}
      {/if}
    {/each}
  </div>
</div>
