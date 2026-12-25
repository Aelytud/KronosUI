<script lang="ts">
  import { AreaChart, BarChart, BarGauge, Button, ChartPanel, Donut, Gauge, Segmented, Sparkline, TrendChart, formatUnit } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { hours, LONG, wave } from '../../../../demo/gallery/data.js';
  const labels = hours(48);
  const two = [{ name: 'In', data: wave(48, 40, 20) }, { name: 'Out', data: wave(48, 20, 10, 3) }];
</script>

<Spec name="AreaChart">
  <Case label="two lines" full><AreaChart label="Network" unit="Mbit/s" {labels} series={two} thresholds={[{ value: 60, tone: 'warning', label: 'Limit' }]} annotations={[{ at: 20, label: 'Restart' }]} toolbar /></Case>
  <Case label="stacked" w={520}><AreaChart label="Memory" unit="GiB" stacked {labels} series={two} height={180} /></Case>
  <Case label="one line" w={520}><AreaChart label="CPU" unit="%" {labels} series={[two[0]!]} height={180} yMax={100} /></Case>
  <Case label="loading" w={520}><AreaChart label="CPU" loading series={[]} height={180} /></Case>
  <Case label="empty" w={520}><AreaChart label="CPU" series={[]} height={180} emptyTitle="No data yet" emptyDescription="It arrives every minute." /></Case>
  <Case label="narrow" w={280}><AreaChart label="Network" {labels} series={[{ ...two[0]!, name: LONG }, two[1]!]} height={160} /></Case>
</Spec>
<Spec name="BarChart">
  <Case label="default" w={520}><BarChart label="Requests" data={wave(24, 40, 25).map((value, i) => ({ value, label: hours(24)[i] }))} every={4} /></Case>
  <Case label="stacked" w={520}><BarChart label="Answers" legend stack={[{ name: 'OK', tone: 'success' }, { name: 'Failed', tone: 'danger' }]} data={wave(24, 40, 25).map((value, i) => ({ value, parts: [value * 0.9, value * 0.1], label: hours(24)[i] }))} every={6} /></Case>
  <Case label="loading" w={520}><BarChart label="Requests" data={[]} loading /></Case><Case label="empty" w={520}><BarChart label="Requests" data={[]} /></Case>
</Spec>
<Spec name="ChartPanel"><Case label="with controls" w={560}><ChartPanel title="Network" description="Both cards" live expandable>{#snippet controls()}<Segmented value="a" items={[{ value: 'a', label: '1 h' }, { value: 'b', label: '24 h' }]} />{/snippet}<AreaChart label="Network" {labels} series={two} height={160} /></ChartPanel></Case><Case label="loading" w={360}><ChartPanel title="Network" loading /></Case><Case label="narrow" w={260}><ChartPanel title={LONG} subtitle={LONG} expandable>{#snippet controls()}<Button size="sm">1 h</Button>{/snippet}Text</ChartPanel></Case></Spec>
<Spec name="TrendChart"><Case label="default" w={360}><TrendChart label="Temperature" unit="°C" values={wave(48, 21, 2)} {labels} threshold={22} /></Case><Case label="empty" w={360}><TrendChart label="Temperature" values={[]} /></Case></Spec>
<Spec name="Sparkline"><Case label="line, bars, target" row><Sparkline data={wave(24, 40, 20)} label="Load" /><Sparkline kind="bars" data={wave(24, 40, 20)} label="Load" /><Sparkline data={wave(24, 40, 20)} target={50} tone="danger" label="Load" /><Sparkline data={[]} label="Nothing" /></Case></Spec>
<Spec name="Donut"><Case label="values" row><Donut label="Disk" value={0} center="0 %" /><Donut label="Disk" value={42} center="42 %" sub="of 2 TB" /><Donut label="Disk" value={100} center="Full" tone="danger" /></Case></Spec>
<Spec name="Gauge"><Case label="values" row><Gauge label="Load" value={32} unit="%" warnAt={0.7} dangerAt={0.9} /><Gauge label="Load" value={95} unit="%" warnAt={0.7} dangerAt={0.9} sub="16 cores" /><Gauge label="Load" value={null} /><Gauge label="Load" value={null} loading /></Case></Spec>
<Spec name="BarGauge">{#each ['basic', 'gradient', 'lcd'] as const as mode (mode)}<Case label={mode} w={360}><BarGauge {mode} items={[{ label: 'pve-01', value: 34, unit: '%' }, { label: 'pve-02', value: 95, unit: '%', warnAt: 0.7, dangerAt: 0.9 }, { label: LONG, value: 0, sub: 'offline' }]} /></Case>{/each}<Case label="loading" w={360}><BarGauge items={[]} loading /></Case></Spec>
<Spec name="formatUnit"><Case label="numbers" row><span class="u-num">{formatUnit(1234567, 'B')}</span></Case></Spec>
