<script lang="ts">
  import Popover from './Popover.svelte';

  /**
   * Pick a colour: swatches for the common case, hue/saturation/brightness for the rest,
   * hex for exact values. Used for light colours, labels and group colours.
   */
  interface Props {
    value?: string;
    label?: string;
    swatches?: string[];
    disabled?: boolean;
    onchange?: (hex: string) => void;
  }

  const DEFAULT_SWATCHES = ['#ff9f43', '#ffd166', '#f6f1e9', '#cfe8ff', '#7bdff2', '#06d6a0', '#4797ff', '#b388eb', '#ff6b9a', '#ef476f'];

  let { value = $bindable('#ffd166'), label = 'Colour', swatches = DEFAULT_SWATCHES, disabled = false, onchange }: Props = $props();

  function hexToHsv(hex: string): [number, number, number] {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    const n = m ? parseInt(m[1] ?? '000000', 16) : 0;
    const r = ((n >> 16) & 255) / 255;
    const g = ((n >> 8) & 255) / 255;
    const b = (n & 255) / 255;
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    let h = 0;
    if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, max ? d / max : 0, max];
  }
  function hsvToHex(h: number, s: number, v: number): string {
    const f = (n: number) => {
      const k = (n + h / 60) % 6;
      return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
    };
    return `#${[f(5), f(3), f(1)].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
  }

  const hsv = $derived(hexToHsv(value));
  let hexDraft = $state('');
  $effect(() => {
    hexDraft = value;
  });

  function set(hex: string): void {
    value = hex.toLowerCase();
    onchange?.(value);
  }

  function pad(e: PointerEvent): void {
    const el = e.currentTarget as HTMLElement;
    const move = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const s = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
      const v = 1 - Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
      set(hsvToHex(hsv[0], s, v));
    };
    el.setPointerCapture(e.pointerId);
    move(e);
    el.onpointermove = move;
    el.onpointerup = () => (el.onpointermove = null);
  }

  function padKey(e: KeyboardEvent): void {
    const step = e.shiftKey ? 0.1 : 0.02;
    let [h, s, v] = hsv;
    if (e.key === 'ArrowLeft') s -= step;
    else if (e.key === 'ArrowRight') s += step;
    else if (e.key === 'ArrowUp') v += step;
    else if (e.key === 'ArrowDown') v -= step;
    else return;
    e.preventDefault();
    set(hsvToHex(h, Math.min(1, Math.max(0, s)), Math.min(1, Math.max(0, v))));
  }
</script>

<Popover label={label} width="232px">
  {#snippet trigger({ open, toggle, id })}
    <button
      type="button"
      class="u-btn u-btn-secondary u-color-trigger"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={id}
      {disabled}
      onclick={toggle}
    >
      <span class="u-color-chip" style:background={value}></span>
      <span class="u-mono">{value}</span>
    </button>
  {/snippet}
  {#snippet children()}
    <div class="u-color">
      <div
        class="u-color-pad"
        role="slider"
        tabindex="0"
        aria-label="Saturation and brightness"
        aria-valuetext={`saturation ${Math.round(hsv[1] * 100)}%, brightness ${Math.round(hsv[2] * 100)}%`}
        aria-valuenow={Math.round(hsv[1] * 100)}
        style:--hue={hsv[0]}
        onpointerdown={pad}
        onkeydown={padKey}
      >
        <span class="u-color-thumb" style:left={`${hsv[1] * 100}%`} style:top={`${(1 - hsv[2]) * 100}%`}></span>
      </div>
      <input
        class="u-color-hue"
        type="range"
        min="0"
        max="359"
        aria-label="Hue"
        value={Math.round(hsv[0])}
        oninput={(e) => set(hsvToHex(Number((e.currentTarget as HTMLInputElement).value), hsv[1] || 0.6, hsv[2] || 0.9))}
      />
      <div class="u-color-swatches" role="group" aria-label="Presets">
        {#each swatches as s (s)}
          <button
            type="button"
            class={['u-color-swatch', s.toLowerCase() === value.toLowerCase() ? 'is-on' : ''].filter(Boolean).join(' ')}
            style:background={s}
            aria-label={s}
            aria-pressed={s.toLowerCase() === value.toLowerCase()}
            onclick={() => set(s)}
          ></button>
        {/each}
      </div>
      <input
        class="u-input u-mono"
        aria-label="Hex"
        bind:value={hexDraft}
        onchange={() => {
          const v = hexDraft.startsWith('#') ? hexDraft : `#${hexDraft}`;
          if (/^#[0-9a-f]{6}$/i.test(v)) set(v);
          else hexDraft = value;
        }}
      />
    </div>
  {/snippet}
</Popover>
