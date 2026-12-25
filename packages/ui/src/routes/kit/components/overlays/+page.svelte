<script lang="ts">
  import {
    AccountPanel, Button, ColorPicker, Combobox, CommandMenu, ConfirmDialog, ContextMenu, DatePicker, DateRangePicker, Dialog, Drawer, Dropdown, FilterBar, Input, MultiSelect,
    NotificationCenter, Panel, Popover, Select, ShortcutHelp, ThemeMenu, TimePicker, Tooltip, WidgetPicker, WorkspaceSwitcher, pushToast,
    type WidgetOption
  } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { combo, few, LONG, longMenu, many, menu, noop, notifications } from '../../../../demo/gallery/data.js';

  let dialog = $state(false);
  let tall = $state(false);
  let confirm = $state(false);
  let drawer = $state<'' | 'sm' | 'md' | 'lg' | 'xl' | 'left'>('');
  let aside = $state(false);
  let help = $state(false);
  let picker = $state(false);
  let picked = $state<WidgetOption | null>(null);
  let editing = $state(false);
  let name = $state('Living room');
  const widgets: WidgetOption[] = [
    { kind: 'climate', label: 'Climate', description: 'Temperature and target of a room', group: 'Rooms', w: 4, h: 4 },
    { kind: 'light', label: 'Light', description: 'One light with its brightness', group: 'Rooms', w: 3, h: 2 },
    { kind: 'wide', label: 'Energy', description: LONG, group: 'House', w: 12, h: 4 },
    { kind: 'tall', label: 'Agenda', description: 'What is on today', group: 'House', w: 3, h: 8 }
  ];
  const groups = [{ title: 'Go to', items: [{ label: 'Machines', shortcut: 'g m' }, { label: 'Settings', hint: 'Appearance, access' }] }, { title: 'Actions', items: [{ label: 'New machine' }, { label: LONG, hint: LONG }] }];
</script>

{#snippet fields()}
  <Select label="Few" options={few} value="pve-01" />
  <Select label="Many" options={many} value="n42" />
  <MultiSelect label="Several" options={many} value={['n1']} />
  <Combobox label="Device" options={combo} />
  <DatePicker label="Day" />
  <TimePicker label="Time" />
{/snippet}
{#snippet buttons()}
  <Dropdown items={menu}>{#snippet trigger({ toggle, open })}<Button onclick={toggle} aria-expanded={open} iconRight="chevron-down">Menu</Button>{/snippet}</Dropdown>
  <Dropdown items={longMenu} align="end">{#snippet trigger({ toggle, open })}<Button onclick={toggle} aria-expanded={open} iconRight="chevron-down">Long menu</Button>{/snippet}</Dropdown>
  <Popover label="Quick settings" width="260px">
    {#snippet trigger({ toggle, open, id })}<Button onclick={toggle} aria-expanded={open} aria-controls={id}>Popover</Button>{/snippet}
    {#snippet children({ close })}<div class="stack"><Input label="Name" value="gitlab" /><Select label="Host" options={few} value="pve-01" /><Tooltip label="Closes it"><Button size="sm" variant="primary" onclick={close}>Done</Button></Tooltip></div>{/snippet}
  </Popover>
  <ColorPicker />
  <DateRangePicker align="start" />
  <WorkspaceSwitcher name="Kronos" sub="fra-01" items={[{ id: 'a', label: 'fra-01', sub: 'Frankfurt' }, { id: 'b', label: 'lab-01' }, { id: 'c', label: LONG }]} current="a" onCreate={noop} createLabel="New site" />
  <WorkspaceSwitcher name="fra-01" variant="crumb" align="end" items={many.map((m) => ({ id: m.value, label: m.label }))} current="n40" />
  <ThemeMenu align="start" />
  <NotificationCenter items={notifications} onread={noop} onunread={noop} ondismiss={noop} href="#all" settingsHref="#set" />
  <AccountPanel placement="topbar" name="Alex Berg" sub="alex" items={menu} />
{/snippet}

<Spec name="Clipping frames" note="Each frame hides what runs over its edge. No menu may be cut off by it.">
  <Case label="hidden overflow" full><div class="clip" data-clip><div class="grid">{@render fields()}</div><div class="line">{@render buttons()}</div></div></Case>
  <Case label="scrolling frame" w={420}><div class="clip is-scroll" data-clip><div class="grid">{@render fields()}</div><p>Scroll here with a menu open: it follows, and hides with its field.</p><div class="line">{@render buttons()}</div></div></Case>
  <Case label="moved and scaled frame" w={360}><div class="clip is-moved" data-clip>{@render fields()}</div></Case>
</Spec>

<Spec name="Dropdown"><Case label="left and right" row>{@render buttons()}</Case></Spec>
<Spec name="Tooltip"><Case label="on each side" row><Tooltip label="Above"><Button>Top</Button></Tooltip><Tooltip label="Below" side="bottom" shortcut="mod+b"><Button>Bottom</Button></Tooltip><Tooltip label="Beside" side="right"><Button>Right</Button></Tooltip><Tooltip label={LONG}><Button>Long</Button></Tooltip></Case></Spec>
<Spec name="ContextMenu"><Case label="right click, or Shift+F10" w={320}><ContextMenu items={menu}><div class="ctx" data-ctx tabindex="0" role="button">Right click here</div></ContextMenu></Case></Spec>

<Spec name="Dialog">
  <Case label="buttons" row>
    <Button data-open="dialog" onclick={() => (dialog = true)}>Dialog with fields</Button>
    <Button data-open="tall" onclick={() => (tall = true)}>Tall dialog</Button>
    <Button data-open="confirm" onclick={() => (confirm = true)}>Confirm</Button>
    <Button data-open="help" onclick={() => (help = true)}>Shortcuts</Button>
    <Button data-open="command" onclick={() => window.dispatchEvent(new CustomEvent('kronos:command'))}>Commands</Button>
  </Case>
  <Case label="inline" w={460}><Dialog inline open title="Rename gitlab" description="The address stays the same.">{#snippet footer()}<Button variant="ghost">Cancel</Button><Button variant="primary">Rename</Button>{/snippet}<Input label="Name" value="gitlab" /></Dialog></Case>
</Spec>
<Spec name="ConfirmDialog">
  <Case label="danger" w={460}><ConfirmDialog inline open title="Delete gitlab?" description="Its disk is deleted too. This cannot be undone." confirmLabel="Delete" tone="danger" /></Case>
  <Case label="loading" w={460}><ConfirmDialog inline open loading title="Restart gitlab?" confirmLabel="Restart" tone="neutral" /></Case>
  <Case label="long" w={320}><ConfirmDialog inline open title="Delete {LONG}?" description={LONG} confirmLabel="Delete it for good" /></Case>
</Spec>
<Spec name="Drawer"><Case label="sizes" row>{#each ['sm', 'md', 'lg', 'xl', 'left'] as const as s (s)}<Button data-open="drawer-{s}" onclick={() => (drawer = s)}>{s}</Button>{/each}</Case><Case label="page stays usable" row><Button data-open="aside" onclick={() => (aside = true)}>Beside the page</Button></Case></Spec>
<Spec name="CommandMenu"><Case label="inline" w={640}><CommandMenu overlay={false} {groups} /></Case></Spec>
<Spec name="WidgetPicker"><Case label="add and change" row><Button data-open="widgets" onclick={() => { picked = null; editing = false; picker = true; }}>Add a widget</Button><Button data-open="widget-edit" onclick={() => { picked = widgets[0]!; editing = true; picker = true; }}>Change a widget</Button></Case></Spec>
<Spec name="Toasts">
  <Case label="tones" row>
    <Button data-open="toast" onclick={() => { pushToast({ title: 'Saved' }); pushToast({ title: 'gitlab is running', tone: 'success', description: 'It took 14 seconds.' }); pushToast({ title: 'Disk almost full', tone: 'warning', actionLabel: 'Open', onAction: noop }); pushToast({ title: LONG, description: LONG, tone: 'danger' }); }}>Show four</Button>
  </Case>
</Spec>

<div class="corner"><Dropdown items={menu} align="end">{#snippet trigger({ toggle })}<Button data-corner onclick={toggle}>Corner</Button>{/snippet}</Dropdown></div>

<CommandMenu {groups} />
<ShortcutHelp bind:open={help} hotkey="" />
<ConfirmDialog bind:open={confirm} title="Delete gitlab?" description="Its disk is deleted too." confirmLabel="Delete" onconfirm={() => (confirm = false)} />
<Dialog bind:open={dialog} title="New machine" description="It starts once it is ready.">
  {@render fields()}
  <div class="line">{@render buttons()}</div>
  {#snippet footer()}<Button onclick={() => pushToast({ title: 'Checked', tone: 'success' })}>Check</Button><Button variant="danger" onclick={() => (confirm = true)}>Delete</Button><Button variant="primary" onclick={() => (dialog = false)}>Create</Button>{/snippet}
</Dialog>
<Dialog bind:open={tall} title={LONG} description={LONG}>
  {#each Array.from({ length: 16 }, (_, i) => i) as i (i)}<Input label="Field {i + 1}" value="" />{/each}
  <Select label="At the end" options={many} value="n3" />
  {#snippet footer()}<Button variant="ghost" onclick={() => (tall = false)}>Cancel</Button><Button variant="primary">Save</Button>{/snippet}
</Dialog>
{#each ['sm', 'md', 'lg', 'xl', 'left'] as const as s (s)}
  <Drawer open={drawer === s} onclose={() => (drawer = '')} side={s === 'left' ? 'left' : 'right'} size={s === 'left' ? 'md' : s} title="gitlab" description="pve-01, 10.0.10.21">
    {#snippet actions()}<Button size="sm">Open</Button>{/snippet}
    <div class="stack">{@render fields()}<div class="line">{@render buttons()}</div></div>
    {#snippet footer()}<Button variant="ghost" onclick={() => (drawer = '')}>Cancel</Button><Button variant="primary" onclick={() => (drawer = '')}>Save</Button>{/snippet}
  </Drawer>
{/each}
<Drawer bind:open={aside} modal={false} phone="bottom" size="sm" title="Customize" description="The page behind shows it at once."><div class="stack">{@render fields()}</div></Drawer>
<WidgetPicker bind:open={picker} bind:picked {editing} options={widgets} onsave={() => (picker = false)} autosave onreset={() => (name = 'Living room')} canSave={name !== ''}>
  {#snippet preview(o)}<Panel title={o.label}><span class="u-muted">{o.w} × {o.h}</span></Panel>{/snippet}
  {#snippet live()}<Panel title={name}><span class="u-muted">21.5 °C</span></Panel>{/snippet}
  {#snippet form()}<Input label="Name" bind:value={name} /><Select label="Sensor" options={many} value="n2" /><p>The name is shown on the card.</p>{/snippet}
</WidgetPicker>

<style>
  .clip { overflow: hidden; display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-4); border-radius: var(--radius-lg); box-shadow: inset 0 0 0 1px var(--line-strong); }
  .clip.is-scroll { height: 260px; overflow: auto; }
  .clip.is-moved { transform: translateX(2px) scale(0.98); filter: brightness(1); }
  .clip p { height: 420px; margin: 0; padding-top: var(--space-8); font-size: 13px; color: var(--ink-muted); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--space-3); }
  .line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
  .stack { display: flex; flex-direction: column; align-items: stretch; gap: var(--space-3); }
  .ctx { padding: var(--space-6); border-radius: var(--radius-md); background: var(--bg-200); }
  .corner { position: fixed; right: 4px; bottom: 4px; z-index: 30; }
</style>
