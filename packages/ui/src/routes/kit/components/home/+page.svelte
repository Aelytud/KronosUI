<script lang="ts">
  import { EnergyFlow, EntityTile, LevelBar, PortMap, TempStepper, ThermostatDial, TOPO_NODE, Topology, TopologyNode, type PortItem } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { LONG, noop, wave } from '../../../../demo/gallery/data.js';
  const ports: PortItem[] = Array.from({ length: 24 }, (_, i) => ({ idx: i + 1, up: i % 5 !== 0, speed: i > 21 ? 10000 : 1000, poe: i % 4 === 0 ? 6.4 : null, tone: i === 7 ? ('danger' as const) : undefined, disabled: i === 10, label: i === 3 ? 'pve-01' : undefined }));
  const W = TOPO_NODE.w;
  let selected = $state<string | null>('pve');
  let port = $state<number | null>(4);
</script>

<Spec name="EntityTile">
  <Case label="light on" w={240}><EntityTile name="Kitchen" icon="lightbulb" kind="level" on level={60} hue={40} area="Kitchen" ontoggle={noop} onlevel={noop} /></Case>
  <Case label="light off" w={240}><EntityTile name="Hallway" icon="lightbulb" kind="toggle" ontoggle={noop} /></Case>
  <Case label="hover" w={240} force="hover"><EntityTile name="Hallway" icon="lightbulb" kind="toggle" ontoggle={noop} /></Case><Case label="focus" w={240} force="focus"><EntityTile name="Hallway" icon="lightbulb" kind="toggle" on ontoggle={noop} /></Case>
  <Case label="climate" w={240}><EntityTile name="Bedroom" icon="thermometer" kind="climate" on target={21} current={19.5} ontarget={noop} /></Case>
  <Case label="sensor" w={240}><EntityTile name="Outside" icon="thermometer" kind="sensor" state="4.2 °C" trend={wave(24, 5, 2)} /></Case>
  <Case label="action" w={240}><EntityTile name="Good night" icon="moon" kind="action" onaction={noop} /></Case>
  <Case label="busy" w={240}><EntityTile name="Kitchen" icon="lightbulb" busy ontoggle={noop} /></Case><Case label="unavailable" w={240}><EntityTile name="Garage" icon="door" unavailable /></Case>
  <Case label="compact" w={180}><EntityTile compact name="Kitchen" icon="lightbulb" on ontoggle={noop} /></Case><Case label="long" w={180}><EntityTile name={LONG} area={LONG} icon="lightbulb" state={LONG} kind="sensor" /></Case>
</Spec>
<Spec name="LevelBar"><Case label="values" w={240}><div class="stack"><LevelBar label="Brightness" value={0} onchange={noop} /><LevelBar label="Brightness" value={45} onchange={noop} /><LevelBar label="Brightness" value={100} onchange={noop} /></div></Case><Case label="focus" w={240} force="focus"><LevelBar label="Brightness" value={45} onchange={noop} /></Case></Spec>
<Spec name="TempStepper"><Case label="heating" w={280}><TempStepper target={22} current={19} onchange={noop} /></Case><Case label="at target" w={208}><TempStepper target={20} current={20} onchange={noop} /></Case><Case label="too warm" w={280}><TempStepper target={19} current={20.9} onchange={noop} /></Case><Case label="cools" w={280}><TempStepper cools target={19} current={24} onchange={noop} /></Case><Case label="no sensor" w={160}><TempStepper target={30} max={30} current={null} onchange={noop} /></Case></Spec>
<Spec name="ThermostatDial">{#each ['heat', 'cool', 'auto', 'off'] as const as mode (mode)}<Case label={mode}><ThermostatDial target={21} current={mode === 'cool' ? 25 : 19} {mode} label="Living room" onchange={noop} /></Case>{/each}</Spec>
<Spec name="EnergyFlow">
  <Case label="default" full><EnergyFlow sources={[{ id: 's1', name: 'Roof south', watts: 3120, kind: 'solar' }, { id: 's2', name: 'Garage', watts: 640, kind: 'solar' }, { id: 'b1', name: 'House battery', watts: 0, kind: 'battery', level: 100, detail: 'Full' }, { id: 'g', name: 'Grid', watts: 0, kind: 'grid' }]} uses={[{ id: 'u1', name: 'Heat pump', watts: 1180, kind: 'use' }, { id: 'u2', name: 'Rack UPS', watts: 124, kind: 'use', level: 98, detail: 'On mains' }, { id: 'u3', name: 'Everything else', watts: 310, kind: 'rest' }, { id: 'b2', name: 'Garage battery', watts: 1450, kind: 'battery', level: 43, detail: 'full in 3 h' }, { id: 'g2', name: 'Sold to the grid', watts: 696, kind: 'grid' }]} /></Case>
  <Case label="narrow" w={320}><EnergyFlow sources={[{ id: 'g', name: 'Grid', watts: 420, kind: 'grid' }]} uses={[{ id: 'u', name: LONG, watts: 420, kind: 'use' }]} /></Case><Case label="nothing" w={420}><EnergyFlow sources={[]} uses={[]} /></Case>
</Spec>
<Spec name="PortMap"><Case label="24 ports"><PortMap label="Switch" {ports} selected={port} onselect={(i) => (port = i)} /></Case><Case label="narrow" w={280}><PortMap label="Switch" {ports} onselect={noop} /></Case></Spec>
<Spec name="Topology">
  <Case label="default" full><div class="map"><Topology width={760} height={320} minimap activeNodeId={selected} legend={[{ label: '10 GbE', speed: '10g', state: 'active' }, { label: 'Degraded', speed: '1g', state: 'degraded' }]}
    zones={[{ x: 480, y: 40, w: 220, h: 240, label: 'Servers' }]}
    links={[{ from: 'gw', to: 'sw', points: [[40 + W, 160], [260, 160]], speed: '10g', state: 'active', rate: '1.2 Gbit/s' }, { from: 'sw', to: 'pve', points: [[260 + W, 160], [460, 160], [460, 106], [510, 106]], speed: '1g', state: 'active' }, { from: 'sw', to: 'nas', points: [[260 + W, 160], [460, 160], [460, 226], [510, 226]], speed: '1g', state: 'degraded', title: 'Runs at 100 Mbit/s', note: 'Check the cable' }]}>
    <TopologyNode id="gw" x={40} y={134} name="Gateway" kind="firewall" addr="10.0.0.1" onclick={noop} />
    <TopologyNode id="sw" x={260} y={134} name="Core switch" kind="switch" status={{ tone: 'success', label: 'Online' }} onclick={noop} />
    <TopologyNode id="pve" x={510} y={80} name="pve-01" kind="server" count={12} selected={selected === 'pve'} onclick={() => (selected = selected ? null : 'pve')} details={[{ label: 'CPU', value: '34 %', meter: 34 }]} ontoggle={noop} />
    <TopologyNode id="nas" x={510} y={200} name={LONG} kind="nas" status={{ tone: 'danger', label: 'Slow' }} onclick={noop} />
  </Topology></div></Case>
</Spec>
<Spec name="TopologyNode"><Case label="open card" full><div class="node"><TopologyNode x={0} y={0} name="pve-01" kind="server" addr="10.0.10.11" expanded ontoggle={noop} onclick={noop} status={{ tone: 'success', label: 'Online' }} details={[{ label: 'CPU', value: '34 %', meter: 34 }, { label: 'Kernel', value: '6.8.12', mono: true }]} /></div></Case></Spec>

<style>
  .stack { display: flex; flex-direction: column; gap: var(--space-3); }
  .map { height: 380px; display: flex; }
  .map > :global(*) { flex: 1; min-width: 0; }
  .node { position: relative; height: 180px; }
</style>
