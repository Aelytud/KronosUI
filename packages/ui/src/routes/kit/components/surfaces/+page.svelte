<script lang="ts">
  import {
    Accordion, Button, Card, Inspector, KeyValue, PageHeader, PageLayout, Panel, ResourceOverview, Reveal, Section, Swap, SectionDisclosure, StatTile, Status, Tree, TreeRow, CapacityBar, Input, Segmented, Switch
  } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { LONG, menu, noop, wave } from '../../../../demo/gallery/data.js';
  let shown = $state(false);
  let side = $state('a');
  const kv = [{ label: 'Address', value: '10.0.10.21', mono: true, copy: true }, { label: 'Cores', value: 4 }, { label: 'Image', value: LONG }];
</script>

<Spec name="Panel">
  <Case label="title, menu" w={360}><Panel title="Machines" pill="3" {menu}>Something in it.</Panel></Case>
  <Case label="link, aside" w={360}><Panel title="Machines" href="#Panel" aside="Last 24 hours">Something in it.</Panel></Case>
  <Case label="loading" w={360}><Panel title="Machines" loading>Something in it.</Panel></Case>
  <Case label="flush" w={360}><Panel title="Machines" flush><div class="fill">Edge to edge</div></Panel></Case>
  <Case label="no title" w={360}><Panel>Only text.</Panel></Case>
  <Case label="long title" w={260}><Panel title={LONG} {menu} aside="Now">Text</Panel></Case>
</Spec>
<Spec name="Card">
  <Case label="plain" w={300}><Card title="gitlab" description="Code and pipelines">Text</Card></Case>
  <Case label="can be pressed" w={300}><Card title="gitlab" description="Code and pipelines" onclick={noop} aside="4 GiB" /></Case>
  <Case label="hover" w={300} force="hover"><Card title="gitlab" description="Code and pipelines" onclick={noop} /></Case>
  <Case label="focus" w={300} force="focus"><Card title="gitlab" description="Code and pipelines" onclick={noop} /></Case>
  <Case label="long" w={220}><Card title={LONG} description={LONG} aside="Now" /></Case>
</Spec>
<Spec name="StatTile">
  <Case label="plain" w={260}><StatTile label="Machines" value={14} sub="2 stopped" /></Case>
  <Case label="trend" w={260}><StatTile label="Power" icon="zap" value={412} unit="W" trend={wave(24, 400, 60)} href="#StatTile" /></Case>
  <Case label="fill, tone" w={260}><StatTile label="Disk" value={91} unit="%" fill={0.91} tone="danger" sub="38 GiB free" /></Case>
  <Case label="hover" w={260} force="hover"><StatTile label="Power" value={412} unit="W" onclick={noop} /></Case>
  <Case label="loading" w={260}><StatTile label="Power" value="" loading /></Case>
  <Case label="long" w={180}><StatTile label={LONG} value="1,204,332" unit="requests" sub={LONG} /></Case>
</Spec>
<Spec name="Section"><Case label="default" w={420}><Section title="Network" aside="2 cards">Text below the title.</Section></Case></Spec>
<Spec name="Reveal"><Case label="comes and goes" w={460}><div class="u-reveal" style="gap: var(--space-4)"><Switch label="Own port" bind:checked={shown} /><Reveal when={shown}><Input label="Port" value="25565" /><Input label="Name" value="game" /></Reveal><Button>Below</Button></div></Case></Spec>
<Spec name="Swap"><Case label="one of two" w={460}><div class="u-reveal" style="gap: var(--space-4)"><Segmented bind:value={side} items={[{ value: 'a', label: 'One field' }, { value: 'b', label: 'Three fields' }]} /><Swap key={side}>{#if side === 'a'}<Input label="Only" value="" />{:else}<Input label="First" value="" /><Input label="Second" value="" /><Input label="Third" value="" />{/if}</Swap><Button>Below</Button></div></Case></Spec>
<Spec name="SectionDisclosure"><Case label="closed" w={460}><SectionDisclosure title="Network" description="Address and ports" summary={['Shared address', 'Port 22']}><Input label="Port" /></SectionDisclosure></Case><Case label="open" w={460}><SectionDisclosure open title="Network" description="Address and ports"><Input label="Port" /></SectionDisclosure></Case><Case label="hover" w={460} force="hover"><SectionDisclosure title="Network" /></Case></Spec>
<Spec name="Accordion"><Case label="default" w={460}><Accordion items={[{ title: 'What is backed up?', content: LONG, open: true }, { title: 'How often?', meta: 'daily', content: 'Every night.' }, { title: LONG, content: 'Text' }]} /></Case><Case label="focus" w={460} force="focus"><Accordion items={[{ title: 'One', content: 'Text' }, { title: 'Two', content: 'Text' }]} /></Case></Spec>
<Spec name="KeyValue"><Case label="default" w={420}><KeyValue items={kv} /></Case><Case label="narrow" w={240}><KeyValue items={kv} /></Case></Spec>
<Spec name="Tree"><Case label="default" w={360}><Tree><TreeRow>services</TreeRow><TreeRow depth={1} active meta="3 pods" onclick={noop}>gitlab</TreeRow><TreeRow depth={2} method="GET" onclick={noop}>/api/v1/projects</TreeRow><TreeRow depth={1} lastChild muted>{LONG}</TreeRow></Tree></Case></Spec>
<Spec name="PageHeader">
  <Case label="everything" full><PageHeader title="gitlab" breadcrumbs={[{ label: 'Machines', href: '#' }, { label: 'gitlab' }]} description="Code and pipelines" meta={[{ value: '4', label: 'cores' }, { value: '8 GiB', label: 'memory' }]} tabs={[{ value: 'a', label: 'Overview' }, { value: 'b', label: 'Logs', count: 3 }]} activeTab="a">{#snippet status()}<Status tone="success">Running</Status>{/snippet}{#snippet actions()}<Button>Restart</Button><Button variant="primary">Open</Button>{/snippet}</PageHeader></Case>
  <Case label="only a title" full><PageHeader title="Machines" /></Case>
  <Case label="loading" full><PageHeader title="Machines" loading meta={[{ value: 3, label: 'nodes' }]} /></Case>
  <Case label="narrow" w={320}><PageHeader title={LONG} description={LONG}>{#snippet actions()}<Button>Restart</Button><Button variant="primary">Open</Button>{/snippet}</PageHeader></Case>
</Spec>
<Spec name="PageLayout"><Case label="split" full><div class="frame"><PageLayout variant="split">{#snippet header()}<PageHeader title="Machines" />{/snippet}{#snippet inspector()}<Panel title="Details">Text</Panel>{/snippet}<Panel title="List">Text</Panel></PageLayout></div></Case></Spec>
<Spec name="Inspector"><Case label="default" full><div class="frame is-row"><div class="grow">The page</div><Inspector title="gitlab" subtitle="pve-01" onclose={noop} widthKey="gallery">{#snippet status()}<Status tone="success">Running</Status>{/snippet}{#snippet actions()}<Button size="sm">Restart</Button>{/snippet}<Section title="Facts"><KeyValue items={kv} /></Section></Inspector></div></Case></Spec>
<Spec name="ResourceOverview"><Case label="default" full><ResourceOverview items={[{ label: 'CPU', value: 12, total: 48, caption: '12 of 48 cores' }, { label: 'Memory', value: 118, total: 128, caption: '118 of 128 GiB', tone: 'danger' }, { label: 'Graphics', value: null, total: 0, caption: 'None' }]} /></Case></Spec>
<Spec name="CapacityBar"><Case label="states" w={280}><div class="bars"><CapacityBar label="Part used" total={100} reserved={60} primary={35} used={42} /><CapacityBar label="Empty" total={100} reserved={0} /><CapacityBar label="Full" total={100} reserved={100} used={100} /><CapacityBar compact label="Compact" total={100} reserved={50} /></div></Case></Spec>

<style>
  .fill { padding: var(--space-4); background: var(--bg-200); }
  .frame { height: 320px; overflow: hidden; display: flex; flex-direction: column; border-radius: var(--radius-lg); box-shadow: inset 0 0 0 1px var(--line); }
  .frame.is-row { flex-direction: row; }
  .grow { flex: 1; padding: var(--space-4); }
  .bars { display: flex; flex-direction: column; gap: var(--space-4); }
</style>
