<script lang="ts">
  import {
    AppTile, BRAND_ICONS, Button, ClusterNodes, Panel, ScaledPreview, ServerCard, SessionCard, SessionDock, SessionRow, StreamViewer, WorkspaceTile, type ClusterNode
  } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { LONG, noop } from '../../../../demo/gallery/data.js';
  const metric = (pct: number, total: string) => ({ total: 100, reserved: pct, primary: pct / 2, used: pct * 0.7, freeText: `${100 - pct} %`, totalText: total, pct });
  const nodes: ClusterNode[] = [
    { id: 'a', name: 'k8s-main-01', ready: true, subtitle: 'Control plane', cpu: metric(42, '16 cores'), memory: metric(71, '64 GiB'), pods: { used: 48, total: 110 }, workloadsCount: { running: 12, total: 14 }, uptime: '14 d', roomRows: [{ label: 'CPU', reserved: '16.4 cores', free: '0 cores', used: '3.2 cores' }, { label: 'Memory', reserved: '58.1 GiB', free: '5.9 GiB', used: '41.7 GiB' }], health: [{ label: 'Disk', ok: true }, { label: 'Memory', ok: true }], primaryWorkloads: [{ id: 'w', name: 'gitlab', namespace: 'dev', resourcesText: '2 cores, 4 GiB' }] },
    { id: 'b', name: 'k8s-worker-02', ready: true, warnings: ['Disk almost full'], cpu: metric(97, '8 cores'), memory: metric(90, '32 GiB'), uptime: '3 d' },
    { id: 'c', name: LONG, ready: false, offlineMessage: 'Not seen for 12 minutes', cpu: metric(0, '8 cores'), memory: metric(0, '32 GiB') }
  ];
  const states = ['starting', 'running', 'paused', 'stopping', 'stopped', 'error'] as const;
</script>

<Spec name="AppTile">
  <Case label="default" w={280}><AppTile name="GitLab" description="Code and pipelines" href="#" brand={BRAND_ICONS[0]} /></Case>
  <Case label="everything" w={280}><AppTile name="Jellyfin" description="Films and music" icon="play" favorite onfavorite={noop} badge="New" statusTone="success" statusLabel="Running" meta="Media" oninspect={noop} /></Case>
  <Case label="hover" w={280} force="hover"><AppTile name="GitLab" description="Code and pipelines" href="#" onfavorite={noop} oninspect={noop} /></Case>
  <Case label="focus" w={280} force="focus"><AppTile name="GitLab" description="Code and pipelines" href="#" onfavorite={noop} /></Case>
  <Case label="selected" w={280}><AppTile name="GitLab" selected href="#" /></Case><Case label="disabled" w={280}><AppTile name="GitLab" description="No access" disabled /></Case>
  <Case label="large" w={320}><AppTile size="lg" name="GitLab" description="Code and pipelines" href="#" external /></Case><Case label="long" w={200}><AppTile name={LONG} description={LONG} badge="New" onfavorite={noop} /></Case>
</Spec>
<Spec name="SessionRow">
  <Case label="states" w={420}><SessionRow title="GitLab" icon={BRAND_ICONS[0]} meta="2 h ago" action="Open" onclick={noop} /><SessionRow title="Desktop" meta="Starting" busy onclick={noop} /><SessionRow title="Windows" meta="Failed" bad onclick={noop} /><SessionRow title="Old laptop" meta="Off" off /><SessionRow title={LONG} meta="Now" current onclick={noop} external /></Case>
  <Case label="hover" w={420} force="hover"><SessionRow title="GitLab" meta="2 h ago" action="Open" onclick={noop} /></Case><Case label="narrow" w={240}><SessionRow title={LONG} meta="2 hours ago" action="Open" onclick={noop} /></Case>
</Spec>
<Spec name="SessionCard">
  {#each states as s (s)}<Case label={s} w={300}><SessionCard name="Desktop" detail="Ubuntu 24.04" state={s} icon="monitor" started={Date.now() - 4_000_000} progress={s === 'starting' ? 0.4 : undefined} facts={['4 cores', '8 GiB']} onopen={noop} error={s === 'error' ? 'The image is missing.' : undefined}>{#snippet actions()}<Button size="sm" variant="ghost" icon="more" label="More" />{/snippet}</SessionCard></Case>{/each}
  <Case label="hover" w={300} force="hover"><SessionCard name="Desktop" state="running" onopen={noop} /></Case><Case label="long" w={240}><SessionCard name={LONG} detail={LONG} state="error" error={LONG} facts={[LONG, '8 GiB']} /></Case>
</Spec>
<Spec name="SessionDock"><Case label="default" full><SessionDock items={[{ id: 'a', name: 'Desktop', templateName: 'Ubuntu', phase: 'Running', tone: 'success', idleText: 'Stops in 20 min', canOpen: true, canExtend: true, canStop: true }, { id: 'b', name: LONG, phase: 'Starting', tone: 'info' }]} onopen={noop} onextend={noop} onstop={noop} /></Case><Case label="narrow" w={320}><SessionDock items={[{ id: 'a', name: 'Desktop', templateName: 'Ubuntu', phase: 'Running', tone: 'success', canOpen: true, canStop: true }]} /></Case></Spec>
<Spec name="ServerCard">
  {#each ['running', 'starting', 'stopping', 'stopped', 'failed'] as const as s (s)}<Case label={s} w={340}><ServerCard name="minecraft-smp" template="Paper 1.21" status={s} address="10.0.10.40:25565" node="pve-02" uptime="3 d" resources={[{ label: 'CPU', value: '2 cores' }, { label: 'Memory', value: '6 GiB' }]} canPower onpower={noop} onclick={noop} /></Case>{/each}
  <Case label="hover" w={340} force="hover"><ServerCard name="minecraft-smp" status="running" canPower onclick={noop} /></Case><Case label="busy" w={340}><ServerCard name="minecraft-smp" status="running" canPower busy /></Case><Case label="long" w={260}><ServerCard name={LONG} template={LONG} category="Games" address={LONG} status="running" canPower /></Case>
</Spec>
<Spec name="WorkspaceTile"><Case label="default" w={300}><WorkspaceTile name="Ubuntu" description="A desktop with a browser" category="Desktops" icon="monitor" persistence="persistent" resources="4 cores, 8 GiB" onlaunch={noop} /></Case><Case label="launching" w={300}><WorkspaceTile name="Ubuntu" launching onlaunch={noop} /></Case><Case label="selected" w={300}><WorkspaceTile name="Ubuntu" selected statusLabel="Running" statusTone="success" onselect={noop} /></Case><Case label="disabled" w={300}><WorkspaceTile name="Windows" disabled description="No licence" onlaunch={noop} /></Case><Case label="long" w={220}><WorkspaceTile name={LONG} description={LONG} category={LONG} resources={LONG} onlaunch={noop} /></Case></Spec>
<Spec name="ScaledPreview"><Case label="a card at half size"><ScaledPreview w={6} h={4} maxWidth={280} maxHeight={150}><Panel title="Energy">Text</Panel></ScaledPreview></Case></Spec>
<Spec name="ClusterNodes">
  <Case label="default" full><ClusterNodes {nodes} title="Nodes" widthKey="gallery" resources={[{ label: 'CPU', value: 12, total: 32, caption: '12 of 32 cores' }, { label: 'Memory', value: 90, total: 128, caption: '90 of 128 GiB' }]} gpuPools={[{ label: 'Tesla P40', value: 1, max: 2, display: '1 of 2' }]} /></Case>
  <Case label="loading" full><ClusterNodes nodes={[]} resources={[]} loading /></Case><Case label="empty" full><ClusterNodes nodes={[]} resources={[]} /></Case>
</Spec>
<Spec name="StreamViewer">
  <Case label="connected" w={640}><StreamViewer height="320px" title="Desktop" status="connected" latency={18} tools={[{ id: 'k', label: 'Keyboard', icon: 'command', onSelect: noop }, { id: 'f', label: 'Full screen', icon: 'external', active: true, onSelect: noop }, { id: 's', label: 'Stop', icon: 'stop', danger: true, onSelect: noop }]}><div class="screen"></div></StreamViewer></Case>
  {#each ['connecting', 'reconnecting', 'disconnected'] as const as s (s)}<Case label={s} w={420}><StreamViewer height="220px" title="Desktop" status={s} onreconnect={noop}><div class="screen"></div></StreamViewer></Case>{/each}
</Spec>

<style>
  .screen { background: var(--bg-300); }
</style>
