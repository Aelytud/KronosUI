<script lang="ts">
  import { Button, DashboardGrid, Panel, type DashboardItem } from '$lib';

  /* Kit playground: DashboardGrid with plain panels. Edit to drag, resize and remove. */
  interface Card extends DashboardItem {
    title: string;
  }

  let editing = $state(false);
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

<div style="padding: 24px; display: flex; flex-direction: column; gap: 16px;">
  <div style="display: flex; gap: 8px; align-items: center;">
    <h1 style="margin: 0; font-size: 18px;">DashboardGrid</h1>
    <span style="flex: 1"></span>
    <Button variant={editing ? 'primary' : 'secondary'} onclick={() => (editing = !editing)}>
      {editing ? 'Done' : 'Edit dashboard'}
    </Button>
  </div>
  <DashboardGrid
    bind:items
    {editing}
    name={(c) => c.title}
    onremove={() => {}}
    onchange={(list) => (log = [list.map((c) => `${c.id}:${c.w}x${c.h}`).join(' '), ...log].slice(0, 5))}
  >
    {#snippet item(card, s)}
      <Panel title={card.title}>
        <span class="u-muted u-num">{s.w} × {s.h}</span>
      </Panel>
    {/snippet}
  </DashboardGrid>
  <pre class="u-mono u-muted" data-testid="log">{log.join('\n')}</pre>
</div>
