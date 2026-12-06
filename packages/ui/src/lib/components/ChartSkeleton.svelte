<script lang="ts">
  /**
   * The shape of a chart before its data arrives: y labels on the gridlines,
   * a ghost series (line, mirrored pair or bars), x labels and the legend.
   * Everything shares one sweep, so the whole chart shimmers as a unit.
   */
  interface Props {
    kind?: 'line' | 'mirror' | 'bars';
    height?: number;
    /** Legend rows under the plot; 0 hides the legend. */
    series?: number;
    /** Legend as the stats table (Name · Min · Mean · p95 · Max · Last) or a single line. */
    legend?: 'table' | 'line' | false;
    seed?: number;
  }

  let { kind = 'line', height = 240, series = 2, legend = 'table', seed = 7 }: Props = $props();

  const W = 600;
  const H = 100;
  const N = 56;

  // Deterministic noise, so the ghost does not jump between renders.
  function rand(i: number, s: number): number {
    const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }
  function wave(s: number, base: number, amp: number): number[] {
    return Array.from({ length: N }, (_, i) => {
      const slow = Math.sin((i / N) * Math.PI * 2 + s) * 0.5 + Math.sin((i / N) * Math.PI * 5 + s * 2) * 0.18;
      return base + amp * (slow + (rand(i, s) - 0.5) * 0.35);
    });
  }
  function line(vals: number[]): string {
    return vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${((i / (N - 1)) * W).toFixed(1)},${(H - v * H).toFixed(1)}`).join(' ');
  }
  function area(vals: number[], floor: number): string {
    return `${line(vals)} L${W},${H - floor * H} L0,${H - floor * H} Z`;
  }

  const a = $derived(kind === 'mirror' ? wave(seed, 0.75, 0.22) : wave(seed, 0.5, 0.35));
  const b = $derived(kind === 'mirror' ? wave(seed + 3, 0.3, 0.1) : wave(seed + 3, 0.28, 0.18));
  const bars = $derived(Array.from({ length: 40 }, (_, i) => 0.25 + 0.6 * (Math.sin((i / 40) * Math.PI * 2 + seed) * 0.35 + 0.5) + (rand(i, seed) - 0.5) * 0.2));
  const plotH = $derived(Math.max(80, height - 26));
  const yLabels = [52, 44, 48, 40, 30];
  const xLabels = 7;
  const legendRows = $derived(Math.max(1, series));
</script>

<div class="u-cskel" aria-hidden="true">
  <div class="u-cskel-plot" style:height="{plotH}px">
    <div class="u-cskel-y">
      {#each yLabels as w, i}<span class="u-skel is-text" style:width="{w * (kind === 'bars' ? 0.7 : 1)}px" style:--d="{i * 40}ms"></span>{/each}
    </div>
    <div class="u-cskel-area">
      {#each yLabels as _, i}<i class="u-cskel-grid" style:top="{(i / (yLabels.length - 1)) * 100}%"></i>{/each}
      <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none">
        {#if kind === 'bars'}
          {#each bars as v, i}
            <rect class="u-cskel-bar" x={(i / bars.length) * W + 2} width={W / bars.length - 4} y={H - v * H} height={v * H} rx="1.5" style:--i={i} />
          {/each}
        {:else if kind === 'mirror'}
          <path class="u-cskel-fill" d={area(a, 0.5)} />
          <path class="u-cskel-line" d={line(a)} />
          <path class="u-cskel-fill" d={area(b, 0.5)} />
          <path class="u-cskel-line" d={line(b)} />
          <line class="u-cskel-zero" x1="0" x2={W} y1={H / 2} y2={H / 2} />
        {:else}
          <path class="u-cskel-fill" d={area(a, 0)} />
          <path class="u-cskel-line" d={line(a)} />
          {#if series > 1}<path class="u-cskel-line is-2" d={line(b)} />{/if}
        {/if}
      </svg>
    </div>
  </div>
  <div class="u-cskel-x">
    {#each Array(xLabels) as _, i}<span class="u-skel is-text" style:--d="{i * 30}ms"></span>{/each}
  </div>

  {#if legend === 'table'}
    <div class="u-cskel-legend">
      <div class="u-cskel-lrow is-head">
        <span class="u-skel is-text" style:width="36px"></span>
        {#each Array(5) as _}<span class="u-skel is-text u-cskel-num" style:width="26px"></span>{/each}
      </div>
      {#each Array(legendRows) as _, r}
        <div class="u-cskel-lrow">
          <span class="u-cskel-key u-skel"></span>
          <span class="u-skel is-text" style:width="{[92, 76, 104, 84][r % 4]}px"></span>
          {#each Array(5) as _, c}<span class="u-skel is-text u-cskel-num" style:width="{[44, 52, 40, 48, 46][(c + r) % 5]}px"></span>{/each}
        </div>
      {/each}
    </div>
  {:else if legend === 'line'}
    <div class="u-cskel-legend is-line">
      <span class="u-cskel-key u-skel"></span>
      <span class="u-skel is-text" style:width="70px"></span>
      <span class="u-cskel-spacer"></span>
      {#each Array(5) as _, c}<span class="u-skel is-text" style:width="{[54, 66, 60, 62, 58][c]}px"></span>{/each}
    </div>
  {/if}
</div>
