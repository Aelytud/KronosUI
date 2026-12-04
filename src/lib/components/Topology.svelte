<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { TopoLink, TopoZone } from '../platform/types.js';
  import Button from './Button.svelte';

  interface Props {
    width?: number;
    height?: number;
    links: TopoLink[];
    zones?: TopoZone[];
    legend?: Array<{ label: string; speed?: '10g' | '1g' | 'virtual'; state?: 'active' | 'idle' | 'degraded' }> | false;
    activeNodeId?: string | null;
    controls?: Snippet;
    children?: Snippet;
  }

  let {
    width = 860,
    height = 380,
    links,
    zones = [],
    legend = [
      { label: '10 GbE', speed: '10g', state: 'active' },
      { label: '1 GbE', speed: '1g', state: 'active' },
      { label: 'Virtual', speed: 'virtual', state: 'idle' },
      { label: 'Degraded', speed: '1g', state: 'degraded' }
    ],
    activeNodeId = null,
    controls,
    children
  }: Props = $props();

  let zoom = $state(1);
  let hoveredLink = $state<{ link: TopoLink; x: number; y: number } | null>(null);

  function linkPath(pts: [number, number][]): string {
    return pts
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x},${y}`)
      .join(' ');
  }

  function midpoint(pts: [number, number][]): [number, number] {
    if (pts.length === 0) return [0, 0];
    const mid = pts[Math.floor(pts.length / 2)] ?? pts[0]!;
    return mid;
  }

  function isHot(link: TopoLink): boolean {
    if (hoveredLink?.link === link) return true;
    if (!activeNodeId) return false;
    return link.from === activeNodeId || link.to === activeNodeId;
  }
</script>

<div class="u-topo-scroll">
  <div
    class="u-topo"
    style:width="{width}px"
    style:height="{height}px"
    style:transform="scale({zoom})"
    style:transform-origin="top left"
  >
    {#each zones as zone}
      <div
        class="u-zone"
        style:left="{zone.x}px"
        style:top="{zone.y}px"
        style:width="{zone.w}px"
        style:height="{zone.h}px"
      >
        <span class="u-zone-label">{zone.label}</span>
      </div>
    {/each}

    <svg class="u-topo-links" {width} {height} viewBox="0 0 {width} {height}">
      {#each links as link}
        {@const d = linkPath(link.points)}
        {@const hot = isHot(link)}
        {@const dim = activeNodeId !== null && !hot && hoveredLink === null}
        {@const labelPos = link.labelAt ?? midpoint(link.points)}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <g
          class={[
            'u-link',
            link.speed ? `is-${link.speed}` : '',
            link.state ? `is-${link.state}` : '',
            hot ? 'is-hot' : '',
            dim ? 'is-dim' : ''
          ]
            .filter(Boolean)
            .join(' ')}
          onmouseenter={() => {
            const [mx, my] = labelPos;
            hoveredLink = { link, x: mx, y: my };
          }}
          onmouseleave={() => (hoveredLink = null)}
        >
          <path class="u-link-base" {d} />
          {#if link.state !== 'idle' && (link.flow ?? 1) > 0}
            <path class="u-link-flow" {d} />
          {/if}
          <path class="u-link-hit" {d} />
          {#if link.label}
            <text class="u-link-label" x={labelPos[0]} y={labelPos[1] - 6} text-anchor="middle">
              {link.label}
            </text>
          {/if}
        </g>
      {/each}
    </svg>

    {#if children}
      {@render children()}
    {/if}

    {#if hoveredLink}
      <div
        class="u-topo-tip"
        style:left="{hoveredLink.x}px"
        style:top="{Math.max(8, hoveredLink.y - 54)}px"
      >
        <div class="u-tip-title">
          {hoveredLink.link.from} → {hoveredLink.link.to}
        </div>
        <div class="u-topo-tip-main">
          {hoveredLink.link.ports ? `${hoveredLink.link.ports[0]} ↔ ${hoveredLink.link.ports[1]}` : hoveredLink.link.speed ?? 'link'}
        </div>
        {#if hoveredLink.link.rate}
          <div class="u-topo-tip-rate">{hoveredLink.link.rate}</div>
        {/if}
      </div>
    {/if}

    <div class="u-topo-controls">
      {#if controls}
        {@render controls()}
      {:else}
        <Button size="sm" variant="secondary" onclick={() => (zoom = Math.max(0.7, Number((zoom - 0.1).toFixed(1))))}>
          −
        </Button>
        <span class="u-zoom">{Math.round(zoom * 100)}%</span>
        <Button size="sm" variant="secondary" onclick={() => (zoom = Math.min(1.4, Number((zoom + 0.1).toFixed(1))))}>
          +
        </Button>
        <Button size="sm" variant="ghost" onclick={() => (zoom = 1)}>Fit</Button>
      {/if}
    </div>

    {#if legend !== false}
      <div class="u-topo-legend">
        {#each legend as item}
          <span class="u-topo-key">
            <svg width="20" height="8" viewBox="0 0 20 8">
              <line
                x1="0"
                y1="4"
                x2="20"
                y2="4"
                stroke={item.state === 'degraded' ? 'var(--warning)' : 'var(--control-border)'}
                stroke-width={item.speed === '10g' ? 2.5 : 1.5}
                stroke-dasharray={item.speed === 'virtual' ? '2 3' : undefined}
              />
            </svg>
            <span>{item.label}</span>
          </span>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .u-topo-scroll {
    overflow: auto;
    border-radius: var(--radius-md);
  }
</style>
