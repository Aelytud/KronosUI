<script lang="ts">
  import { Button, DashboardGrid, Panel, Switch, type DashboardItem } from '$lib';

  /* Kit playground: DashboardGrid with plain panels. Edit to drag, resize and remove. */
  interface Card extends DashboardItem {
    title: string;
  }

  let editing = $state(false);
  let free = $state(false);
  let gravity = $state(true);
  let items = $state<Card[]>([
    { id: 'climate', title: 'Living room climate', w: 4, h: 4 },
    { id: 'energy', title: 'Energy today', w: 8, h: 4, minW: 4 },
    { id: 'lights', title: 'Lights', w: 3, h: 3 },
    { id: 'door', title: 'Front door', w: 3, h: 2 },
    { id: 'camera', title: 'Driveway camera', w: 6, h: 5, minH: 3 },
    { id: 'weather', title: 'Weather', w: 3, h: 2 },
    { id: 'plugs', title: 'Plugs', w: 3, h: 3 }
  ]);
  let log = $state<string[]>([]);
</script>

<div class="kit-dash">
  <div class="kit-dash-head">
    <h1 class="u-type-title">DashboardGrid</h1>
    <span class="u-spacer"></span>
    <Switch label="Free places" bind:checked={free} />
    <Switch label="Close gaps" bind:checked={gravity} />
    <Button variant={editing ? 'primary' : 'secondary'} onclick={() => (editing = !editing)}>
      {editing ? 'Done' : 'Edit dashboard'}
    </Button>
  </div>
  <DashboardGrid
    bind:items
    {editing}
    {free}
    {gravity}
    name={(c) => c.title}
    onremove={() => {}}
    onedit={(c) => (log = [`settings of ${c.id}`, ...log].slice(0, 5))}
    onduplicate={(c) => (items = [...items, { ...c, id: `${c.id}-${items.length}` }])}
    editable={(c) => c.id !== 'plugs'}
    onchange={(list) => (log = [list.map((c) => `${c.id}:${c.w}x${c.h}@${c.x},${c.y}`).join(' '), ...log].slice(0, 5))}
  >
    {#snippet item(card, s)}
      <Panel title={card.title}>
        <span class="u-muted u-num">{s.w} × {s.h}</span>
      </Panel>
    {/snippet}
  </DashboardGrid>
  <pre class="u-mono u-muted" data-testid="log">{log.join('\n')}</pre>
</div>

<style>
  .kit-dash { padding: var(--space-6); display: flex; flex-direction: column; gap: var(--space-4); }
  .kit-dash-head { display: flex; gap: var(--space-2); align-items: center; }
</style>
