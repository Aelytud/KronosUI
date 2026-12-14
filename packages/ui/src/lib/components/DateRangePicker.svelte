<script lang="ts">
  import Button from './Button.svelte';
  import Calendar from './Calendar.svelte';
  import Icon from './Icon.svelte';

  export interface DatePreset {
    id: string;
    label: string;
    days: number;
  }

  interface Props {
    value?: [Date, Date];
    today?: Date;
    align?: 'start' | 'end';
    presets?: DatePreset[];
    onchange?: (range: [Date, Date], presetId?: string) => void;
  }

  const DEFAULT_PRESETS: DatePreset[] = [
    { id: '24h', label: 'Last 24 hours', days: 1 },
    { id: '7d', label: 'Last 7 days', days: 7 },
    { id: '14d', label: 'Last 14 days', days: 14 },
    { id: '30d', label: 'Last 30 days', days: 30 }
  ];

  let {
    value = $bindable(),
    today = new Date(),
    align = 'end',
    presets = DEFAULT_PRESETS,
    onchange
  }: Props = $props();

  const committed = $derived<[Date, Date]>(
    value ?? [new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6), today]
  );

  let rootEl = $state<HTMLDivElement | null>(null);
  let open = $state(false);
  let draft = $state<[Date | null, Date | null] | null>(null);
  let selectedPreset = $state<string | undefined>(undefined);

  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function fmtHuman(d: Date): string {
    return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  }

  function fmtIso(d: Date | null): string {
    if (!d) return 'Any';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  const activeDraft = $derived<[Date | null, Date | null]>(draft ?? [committed[0], committed[1]]);

  function openMenu(): void {
    draft = [committed[0], committed[1]];
    open = !open;
  }

  function pickDay(d: Date): void {
    selectedPreset = undefined;
    const [a, b] = activeDraft;
    if (!a || b) {
      draft = [d, null];
    } else if (d.getTime() < a.getTime()) {
      draft = [d, a];
    } else {
      draft = [a, d];
    }
  }

  function applyPreset(preset: DatePreset): void {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - preset.days + 1);
    draft = [start, today];
    selectedPreset = preset.id;
  }

  function applyRange(): void {
    const [a, b] = activeDraft;
    if (!a) return;
    const end = b ?? a;
    const next: [Date, Date] = a.getTime() <= end.getTime() ? [a, end] : [end, a];
    value = next;
    onchange?.(next, selectedPreset);
    open = false;
  }

  $effect(() => {
    if (!open || typeof document === 'undefined') return;
    const onOut = (e: MouseEvent) => {
      if (rootEl && e.target instanceof Node && !rootEl.contains(e.target)) open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') open = false;
    };
    document.addEventListener('mousedown', onOut);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOut);
      document.removeEventListener('keydown', onKey);
    };
  });
</script>

<div
  bind:this={rootEl}
  class={['u-dropdown', 'is-attached', 'is-wider', align === 'end' ? 'is-end' : '', open ? 'is-open' : '']
    .filter(Boolean)
    .join(' ')}
>
  <Button class="u-range-btn" iconRight="chevron-down" onclick={openMenu}>
    {fmtHuman(committed[0])} to {fmtHuman(committed[1])}
  </Button>

  {#if open}
    <div class="u-pop u-range-pop">
      <div class="u-range-body">
        <div class="u-range-presets">
          {#each presets as preset}
            <button
              type="button"
              class={['u-menu-item', selectedPreset === preset.id ? 'is-active' : ''].filter(Boolean).join(' ')}
              onclick={() => applyPreset(preset)}
            >
              <span class="u-menu-label">{preset.label}</span>
              {#if selectedPreset === preset.id}
                <span class="u-menu-check"><Icon name="check" /></span>
              {/if}
            </button>
          {/each}
        </div>
        <div class="u-range-cals">
          <Calendar range={activeDraft} {today} offset={-1} hideNext onpick={pickDay} />
          <Calendar range={activeDraft} {today} offset={0} hidePrev onpick={pickDay} />
        </div>
      </div>
      <div class="u-pop-foot">
        <span class="u-range-iso">
          {fmtIso(activeDraft[0])} → {fmtIso(activeDraft[1])}
        </span>
        <div class="flex items-center gap-2">
          <Button size="sm" variant="ghost" onclick={() => (open = false)}>Cancel</Button>
          <Button size="sm" variant="primary" disabled={!activeDraft[0]} onclick={applyRange}>
            Apply
          </Button>
        </div>
      </div>
    </div>
  {/if}
</div>
