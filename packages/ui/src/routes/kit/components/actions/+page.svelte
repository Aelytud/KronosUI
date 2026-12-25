<script lang="ts">
  import {
    Avatar, Badge, BRAND_ICONS, BrandMark, Breadcrumbs, Button, CopyValue, Count, Icon, Kbd, KronosLogo, LogoImage, Meta, Method, Num,
    Pagination, Person, RefreshButton, Segmented, Status, SubNav, Tabs, ThemePicker, Tooltip, UserRow
  } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { LONG, noop } from '../../../../demo/gallery/data.js';

  const VARIANTS = ['primary', 'secondary', 'ghost', 'danger', 'success', 'warning', 'danger-solid'] as const;
  const SIZES = ['md', 'sm'] as const;
  const TONES = ['success', 'warning', 'danger', 'info', 'emerald', 'sky', 'violet', 'amber', 'rose', 'teal', 'orange', 'indigo'] as const;
  let seg = $state('week');
  let tab = $state('logs');
  let pageNo = $state(4);
</script>

<Spec name="Button">
  {#each SIZES as size (size)}
    {#each [['default', undefined], ['hover', 'hover'], ['focus', 'focus'], ['pressed', 'active']] as const as [label, force] (label)}
      <Case label="{size}, {label}" row {force}>
        {#each VARIANTS as v (v)}<Button {size} variant={v}>{v}</Button>{/each}
      </Case>
    {/each}
    <Case label="{size}, disabled" row>{#each VARIANTS as v (v)}<Button {size} variant={v} disabled>{v}</Button>{/each}</Case>
    <Case label="{size}, loading" row>{#each VARIANTS as v (v)}<Button {size} variant={v} loading>{v}</Button>{/each}</Case>
    <Case label="{size}, icons" row>
      <Button {size} icon="plus">Add</Button>
      <Button {size} iconRight="chevron-down">Options</Button>
      <Button {size} icon="play" iconRight="chevron-down" variant="primary">Start</Button>
      <Button {size} icon="trash" label="Delete" />
      <Button {size} icon="more" label="More" variant="ghost" />
      <Button {size} icon="refresh" label="Loading" loading />
      <Button {size} shortcut="mod+s">Save</Button>
      <Button {size} href="#Button">A link</Button>
      <Button {size} href="#Button" disabled>A disabled link</Button>
    </Case>
  {/each}
  <Case label="narrow, long text" w={200}><Button>{LONG}</Button></Case>
  <Case label="full width" w={240}><Button block variant="primary">Create</Button></Case>
</Spec>

<Spec name="RefreshButton">
  <Case label="variants and sizes" row>
    <RefreshButton onrefresh={noop} /><RefreshButton onrefresh={noop} size="sm" /><RefreshButton onrefresh={noop} variant="ghost" />
    <RefreshButton onrefresh={noop}>Refresh</RefreshButton><RefreshButton onrefresh={noop} loading>Refresh</RefreshButton><RefreshButton onrefresh={noop} disabled>Refresh</RefreshButton>
  </Case>
</Spec>

<Spec name="Segmented">
  <Case label="default"><Segmented bind:value={seg} items={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} /></Case>
  <Case label="hover" force="hover"><Segmented value="day" items={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} /></Case>
  <Case label="focus" force="focus"><Segmented value="day" items={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} /></Case>
  <Case label="full width" w={360}><Segmented block value="b" items={[{ value: 'a', label: 'One' }, { value: 'b', label: 'Two' }, { value: 'c', label: 'Three' }]} /></Case>
  <Case label="narrow, many" w={240}><Segmented value="Backups" items={['Overview', 'Console', 'Files', 'Backups', 'Schedules'].map((l) => ({ value: l, label: l }))} /></Case>
</Spec>

<Spec name="Tabs">
  <Case label="with counts" full><Tabs bind:value={tab} items={[{ value: 'overview', label: 'Overview' }, { value: 'logs', label: 'Logs', count: 12 }, { value: 'files', label: 'Files', count: 0 }]} /></Case>
  <Case label="hover" force="hover"><Tabs value="a" items={[{ value: 'a', label: 'Overview' }, { value: 'b', label: 'Logs' }]} /></Case>
  <Case label="focus" force="focus"><Tabs value="a" items={[{ value: 'a', label: 'Overview' }, { value: 'b', label: 'Logs' }]} /></Case>
  <Case label="narrow, many" w={300}><Tabs value="Console" items={['Overview', 'Console', 'Files', 'Backups', 'Schedules', 'Settings'].map((l) => ({ value: l, label: l }))} /></Case>
</Spec>

<Spec name="SubNav">
  <Case label="horizontal" full><SubNav active="b" items={[{ id: 'a', label: 'General', icon: 'settings' }, { id: 'b', label: 'Members', icon: 'users', count: 4 }, { id: 'c', label: 'Billing', disabled: true }]} /></Case>
  <Case label="vertical" w={220}><SubNav orientation="vertical" active="b" items={[{ id: 'a', label: 'General', icon: 'settings' }, { id: 'b', label: 'Members', icon: 'users', count: 4 }, { id: 'c', label: 'Billing', disabled: true }, { id: 'd', label: LONG }]} /></Case>
  <Case label="hover" force="hover" w={220}><SubNav orientation="vertical" active="b" items={[{ id: 'a', label: 'General' }, { id: 'b', label: 'Members' }]} /></Case>
  <Case label="focus" force="focus" w={220}><SubNav orientation="vertical" active="b" items={[{ id: 'a', label: 'General' }, { id: 'b', label: 'Members' }]} /></Case>
  <Case label="narrow, many" w={280}><SubNav active="Files" items={['Overview', 'Console', 'Files', 'Backups', 'Schedules'].map((l) => ({ id: l, label: l }))} /></Case>
</Spec>

<Spec name="CopyValue">
  <Case label="default"><CopyValue value="10.0.10.21" /></Case>
  <Case label="hover" force="hover"><CopyValue value="10.0.10.21" mono /></Case>
  <Case label="focus" force="focus"><CopyValue value="10.0.10.21" mono /></Case>
  <Case label="long" w={220}><CopyValue value="sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08" mono /></Case>
</Spec>

<Spec name="Kbd">
  <Case label="combinations" row><Kbd combo="mod+k" /><Kbd combo="g s" /><Kbd combo="enter" /><Kbd combo="esc" /><Kbd combo="shift+?" /><Kbd>F10</Kbd></Case>
</Spec>

<Spec name="Badge">
  <Case label="tones" row><Badge>neutral</Badge><Badge tone="outline">outline</Badge><Badge tone="dashed">dashed</Badge>{#each TONES as t (t)}<Badge tone={t}>{t}</Badge>{/each}</Case>
  <Case label="with a dot" row><Badge dot>on</Badge><Badge dot="success">running</Badge><Badge tone="outline" dot="danger">failed</Badge></Case>
  <Case label="narrow, long text" w={160}><Badge>{LONG}</Badge></Case>
</Spec>

<Spec name="Status">
  <Case label="tones" row><Status>Off</Status>{#each TONES as t (t)}<Status tone={t}>{t}</Status>{/each}</Case>
  <Case label="variants" row><Status tone="success" pill>Pill</Status><Status tone="success" quiet>Quiet</Status><Status tone="success" mono>mono</Status><Status tone="success" pulse>Live</Status><Status tone="info" busy>Starting</Status></Case>
  <Case label="narrow, long text" w={160}><Status tone="danger">{LONG}</Status></Case>
</Spec>

<Spec name="Count"><Case label="numbers" row><Count>3</Count><Count>42</Count><Count>1204</Count></Case></Spec>
<Spec name="Num"><Case label="values" row><Num value={42} /><Num value={12.5} unit="GiB" /><Num value="n/a" /></Case></Spec>
<Spec name="Method"><Case label="methods" row>{#each ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'WS'] as m (m)}<Method method={m} />{/each}</Case></Spec>
<Spec name="Meta">
  <Case label="default"><Meta items={[{ value: 3, label: 'nodes' }, { value: '99.9 %', label: 'uptime', tone: 'success' }, { label: 'fra-01' }]} /></Case>
  <Case label="loading"><Meta loading items={[{ value: 3, label: 'nodes' }, { value: 1, label: 'warning' }]} /></Case>
</Spec>

<Spec name="Avatar"><Case label="sizes" row>{#each [20, 26, 32, 40, 64] as s (s)}<Avatar name="Alex Berg" size={s} gravatar={false} />{/each}<Avatar name="x" gravatar={false} /></Case></Spec>
<Spec name="Person">
  <Case label="user"><Person name="Alex Berg" sub="alex" /></Case>
  <Case label="group"><Person name="family" sub="4 members" kind="group" /></Case>
  <Case label="long" w={200}><Person name={LONG} sub={LONG} /></Case>
</Spec>
<Spec name="UserRow">
  <Case label="default" w={240}><UserRow name="Alex Berg" email="alex@example.org" onclick={noop} /></Case>
  <Case label="hover" w={240} force="hover"><UserRow name="Alex Berg" email="alex@example.org" onclick={noop} /></Case>
  <Case label="long" w={200}><UserRow name={LONG} email={LONG} onclick={noop} /></Case>
</Spec>

<Spec name="Icon"><Case label="sizes and weights" row>{#each [12, 14, 16, 20, 24, 32] as s (s)}<Icon name="server" size={s} />{/each}<Icon name="server" size={24} weight="bold" /></Case></Spec>
<Spec name="KronosLogo"><Case label="mark and wordmark" row><KronosLogo size={26} /><KronosLogo size={48} /><KronosLogo size={26} variant="wordmark" /></Case></Spec>
<Spec name="BrandMark"><Case label="brands" row>{#each BRAND_ICONS.slice(0, 24) as b (b.slug)}<BrandMark icon={b} size={24} />{/each}<BrandMark icon={BRAND_ICONS[0]!} size={24} tone="mono" /></Case></Spec>
<Spec name="LogoImage"><Case label="icon, picture, missing picture, brand" row><LogoImage size={28} box={48} icon="monitor" /><LogoImage sources={['/favicon.svg']} size={28} box={48} /><LogoImage sources={['/missing.svg']} icon="box" size={28} box={48} /><LogoImage brand={BRAND_ICONS[3]} size={28} box={48} /></Case></Spec>

<Spec name="Breadcrumbs">
  <Case label="default"><Breadcrumbs items={[{ label: 'Compute', href: '#' }, { label: 'Hosts', href: '#' }, { label: 'pve-01' }]} /></Case>
  <Case label="narrow" w={240}><Breadcrumbs items={[{ label: 'Compute', href: '#' }, { label: 'Hosts', href: '#' }, { label: LONG }]} /></Case>
</Spec>
<Spec name="Pagination">
  <Case label="middle"><Pagination total={420} size={20} bind:page={pageNo} /></Case>
  <Case label="first"><Pagination total={60} size={20} page={1} /></Case>
  <Case label="one page"><Pagination total={6} size={20} /></Case>
  <Case label="empty"><Pagination total={0} size={20} /></Case>
  <Case label="narrow" w={300}><Pagination total={42000} size={20} page={1024} /></Case>
</Spec>
<Spec name="Tooltip"><Case label="open on each side" row><div class="tips"><Tooltip label="Above" open><Button>Top</Button></Tooltip><Tooltip label="Below" shortcut="mod+b" side="bottom" open><Button>Bottom</Button></Tooltip><Tooltip label="To the right" side="right" open><Button>Right</Button></Tooltip></div></Case></Spec>
<Spec name="ThemePicker"><Case label="default" w={560}><ThemePicker apply={false} value="dark" /></Case><Case label="narrow" w={280}><ThemePicker apply={false} value="light" /></Case></Spec>

<style>
  .tips { display: flex; flex-wrap: wrap; max-width: 100%; gap: var(--space-8); padding: var(--space-8) var(--space-8) var(--space-8) var(--space-4); }
</style>
