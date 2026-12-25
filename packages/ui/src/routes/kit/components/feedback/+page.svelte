<script lang="ts">
  import {
    AsciiSpinner, Button, Callout, ChartSkeleton, EmptyState, ErrorState, Input, ListSkeleton, LoadingBar, NavProgress, Progress, SignalBars, Skeleton,
    StartCard, StatusLine, Steps, Timeline, UptimeBar, Wizard, type UptimeDay
  } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { LONG, noop } from '../../../../demo/gallery/data.js';

  const steps = [{ label: 'Create the disk', detail: '20 GiB' }, { label: 'Copy the system', hint: 'Ubuntu 24.04' }, { label: 'Start' }];
  const days: UptimeDay[] = Array.from({ length: 60 }, (_, i) => (i === 12 ? { state: 'down', duration: '3 h', note: 'Power cut' } : i === 40 ? 'degraded' : i < 3 ? 'none' : 'up'));
  const events = [
    { time: '14:02', title: 'gitlab started', actor: 'alex', tone: 'success' as const },
    { time: '13:58', title: 'Backup failed', detail: LONG, tone: 'danger' as const, meta: 'pve-02' },
    { time: '13:40', title: 'Copying the system', live: true }
  ];
  let current = $state(0);
  let name = $state('');
</script>

<Spec name="Callout">
  {#each [undefined, 'info', 'success', 'warning', 'danger'] as const as tone (tone)}<Case label={tone ?? 'neutral'} full><Callout {tone} word={tone}>The host was not reachable for 3 minutes.</Callout></Case>{/each}
  <Case label="action, can be closed" full><Callout tone="warning" word="Update" ondismiss={noop}>Version 2.4 is ready.{#snippet action()}<Button size="sm">Install</Button>{/snippet}</Callout></Case>
  <Case label="narrow" w={300}><Callout tone="danger" word="Failed" ondismiss={noop}>{LONG}{#snippet action()}<Button size="sm">Try again</Button>{/snippet}</Callout></Case>
</Spec>
<Spec name="Progress">
  <Case label="default" w={280}><Progress label="Copying" value={40} meta="4 of 10 GB" /></Case>
  <Case label="live" w={280}><Progress label="Copying" value={65} live /></Case>
  <Case label="ends" w={280}><Progress label="Waiting" value={0} /><Progress label="Done" value={100} color="success" /></Case>
  <Case label="long" w={200}><Progress label={LONG} value={40} meta="4 of 10 GB" /></Case>
</Spec>
<Spec name="LoadingBar"><Case label="unknown length" w={280}><LoadingBar label="Loading" /></Case><Case label="40 percent" w={280}><LoadingBar value={40} label="Loading" /></Case></Spec>
<Spec name="NavProgress"><Case label="at the top of the window"><NavProgress active={false} /><span class="u-muted">Shown while a page loads</span></Case></Spec>
<Spec name="Skeleton">
  <Case label="text" w={280}><Skeleton lines={3} /></Case><Case label="block" w={280}><Skeleton shape="block" height={80} /></Case><Case label="circle"><Skeleton shape="circle" width={40} height={40} /></Case>
</Spec>
<Spec name="ListSkeleton"><Case label="plain" w={320}><ListSkeleton rows={3} sub={false} value={false} /></Case><Case label="everything" w={320}><ListSkeleton rows={3} sub value icon /></Case></Spec>
<Spec name="ChartSkeleton">{#each ['line', 'mirror', 'bars'] as const as kind (kind)}<Case label={kind} w={360}><ChartSkeleton {kind} height={160} /></Case>{/each}</Spec>
<Spec name="AsciiSpinner"><Case label="kinds" row>{#each ['dots', 'bar', 'arc', 'pulse'] as const as kind (kind)}<AsciiSpinner {kind} label="Loading" />{/each}</Case></Spec>
<Spec name="EmptyState">
  <Case label="centered" w={420}><EmptyState title="No machines yet" description="Create one to get started.">{#snippet action()}<Button variant="primary" icon="plus">New machine</Button>{/snippet}</EmptyState></Case>
  <Case label="left" w={420}><EmptyState align="start" title="No backups" /></Case>
  <Case label="narrow" w={220}><EmptyState title={LONG} description={LONG} /></Case>
</Spec>
<Spec name="ErrorState">
  <Case label="with retry" w={460}><ErrorState title="Machines could not be loaded" description="The server did not answer." code="502" details="GET /api/v1/machines: connection refused" onretry={noop} /></Case>
  <Case label="narrow" w={240}><ErrorState title={LONG} description={LONG} onretry={noop} /></Case>
</Spec>
<Spec name="Steps">
  <Case label="in a row" full><Steps items={steps} current={1} /></Case><Case label="running" full><Steps items={steps} current={1} running /></Case><Case label="failed" full><Steps items={steps} current={1} failed /></Case>
  <Case label="numbered" full><Steps items={steps} current={1} numbered onselect={noop} /></Case><Case label="vertical" w={280}><Steps items={steps} current={2} vertical /></Case><Case label="narrow" w={280}><Steps items={steps} current={1} numbered /></Case>
</Spec>
<Spec name="Timeline"><Case label="default" w={420}><Timeline items={events} /></Case><Case label="dense" w={420}><Timeline items={events} dense /></Case></Spec>
<Spec name="StatusLine"><Case label="default" full><StatusLine session="fra-01" left={[{ text: 'Connected', tone: 'success', pulse: true }, { text: '3 nodes', href: '#' }]} right={[{ text: 'v0.16.0' }]} /></Case></Spec>
<Spec name="UptimeBar"><Case label="60 days" w={560}><UptimeBar label="gitlab" percent="99.8 %" {days} from="60 days ago" /></Case><Case label="narrow" w={260}><UptimeBar label={LONG} percent="99.8 %" {days} /></Case></Spec>
<Spec name="SignalBars"><Case label="levels" row>{#each [0, 1, 2, 3, 4] as const as level (level)}<SignalBars {level} />{/each}<SignalBars dbm={-61} value /></Case></Spec>
<Spec name="Wizard"><Case label="three steps" full><Wizard bind:current steps={[{ id: 'a', label: 'Basics', hint: 'Name and owner', validate: () => (name.trim() ? null : 'Give the server a name.') }, { id: 'b', label: 'Resources', optional: true }, { id: 'c', label: 'Check' }]} onfinish={noop} oncancel={noop}>{#snippet step(s)}{#if s.id === 'a'}<Input label="Name" bind:value={name} />{:else}<p class="u-muted">{s.label}</p>{/if}{/snippet}</Wizard></Case></Spec>
<Spec name="StartCard">
  <Case label="running" w={460}><StartCard title="Starting gitlab" sub="pve-01" state="running" since={Date.now() - 14000} {steps} current={1} events={events.slice(0, 2)} /></Case>
  <Case label="failed" w={460}><StartCard title="Starting gitlab" state="failed" {steps} current={1} problem="The disk is full. Free some space and try again.">{#snippet actions()}<Button variant="primary">Try again</Button>{/snippet}</StartCard></Case>
  <Case label="done" w={460}><StartCard title="gitlab" state="done" {steps} current={3} note="Opens by itself" /></Case>
  <Case label="idle, narrow" w={280}><StartCard title={LONG} sub={LONG} state="idle" word="Stopped" /></Case>
</Spec>
