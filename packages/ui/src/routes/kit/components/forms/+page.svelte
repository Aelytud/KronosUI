<script lang="ts">
  import {
    applyFilters, Button, Checkbox, ChoiceGrid, Combobox, FileDrop, FilterBar, Input, MultiSelect, NumberInput, PeoplePicker, RadioGroup, Select,
    SettingRow, Slider, StickySaveBar, Switch, TagInput, Textarea, type ActiveFilter
  } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { combo, few, LONG, many, noop, people } from '../../../../demo/gallery/data.js';

  let filters = $state<ActiveFilter[]>([{ field: 'status', op: 'is', value: 'running' }]);
  let search = $state('');
  const rows = [{ name: 'gitlab', status: 'running' }, { name: 'jellyfin', status: 'stopped' }];
  const hits = $derived(applyFilters(rows, filters, (r, f) => r[f as 'name'], search, ['name']));
  const choices = [
    { id: 'a', title: 'Ubuntu', description: 'The usual choice', category: 'Linux', icon: 'server' as const, meta: '24.04' },
    { id: 'b', title: 'Debian', description: LONG, category: 'Linux', icon: 'server' as const, badge: 'New' },
    { id: 'c', title: 'Windows', description: 'Needs a licence', category: 'Windows', icon: 'window' as const, disabled: true }
  ];
</script>

<Spec name="One row" note="Every control in a row has the same height, radius and text size.">
  <Case label="md" full>
    <div class="line">
      <Input value="gitlab" aria-label="Name" /><Input icon="search" hotkey="/" placeholder="Search" aria-label="Search" /><Select options={few} value="pve-01" aria-label="Host" />
      <MultiSelect options={few} value={['pve-01']} /><Combobox options={combo} value="light.hall" /><NumberInput value={4} unit="GiB" /><Button>Cancel</Button><Button variant="primary">Save</Button>
    </div>
  </Case>
  <Case label="with labels" full>
    <div class="line">
      <Input label="Name" value="gitlab" /><Select label="Host" options={few} value="pve-01" /><MultiSelect label="Hosts" options={few} value={['pve-01']} />
      <Combobox label="Device" options={combo} value="light.hall" /><NumberInput label="Memory" value={4} unit="GiB" /><TagInput label="Tags" value={['prod']} />
    </div>
  </Case>
</Spec>

<Spec name="Input">
  <Case label="empty" w={240}><Input label="Name" placeholder="gitlab" /></Case>
  <Case label="filled, hint" w={240}><Input label="Name" value="gitlab" hint="Lower case, no spaces" /></Case>
  <Case label="optional" w={240}><Input label="Note" optional /></Case>
  <Case label="hover" w={240} force="hover"><Input label="Name" value="gitlab" /></Case>
  <Case label="error" w={240}><Input label="Name" value="git lab" error="Names cannot contain spaces." /></Case>
  <Case label="disabled" w={240}><Input label="Name" value="gitlab" disabled /></Case>
  <Case label="read-only" w={240}><Input label="Name" value="gitlab" readonly /></Case>
  <Case label="icon, shortcut" w={240}><Input icon="search" hotkey="/" placeholder="Search" aria-label="Search" /></Case>
  <Case label="suffix, mono" w={240}><Input label="Domain" mono value="git" suffix=".example.org" /></Case>
  <Case label="large" w={240}><Input large placeholder="Search everything" aria-label="Search" /></Case>
  <Case label="password" w={240}><Input label="Password" type="password" value="secret" /></Case>
  <Case label="long text" w={160}><Input label={LONG} value={LONG} error={LONG} /></Case>
</Spec>

<Spec name="Textarea">
  <Case label="empty" w={280}><Textarea label="Note" placeholder="What is this for?" /></Case>
  <Case label="error" w={280}><Textarea label="Note" value="Hello" error="Too short." /></Case>
  <Case label="disabled" w={280}><Textarea label="Note" value="Hello" disabled /></Case>
  <Case label="read-only, mono" w={280}><Textarea label="Key" mono readonly value="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIExampleExampleExample alex" /></Case>
</Spec>

<Spec name="Select">
  <Case label="nothing chosen" w={240}><Select label="Host" options={few} /></Case>
  <Case label="chosen" w={240}><Select label="Host" options={few} value="pve-01" hint="Where it runs" /></Case>
  <Case label="hover" w={240} force="hover"><Select label="Host" options={few} value="pve-01" /></Case>
  <Case label="focus" w={240} force="focus"><Select label="Host" options={few} value="pve-01" /></Case>
  <Case label="error" w={240}><Select label="Host" options={few} error="Choose a host." /></Case>
  <Case label="disabled" w={240}><Select label="Host" options={few} value="pve-01" disabled /></Case>
  <Case label="many options" w={240}><Select label="Machine" options={many} value="n42" /></Case>
  <Case label="no options" w={240}><Select label="Host" options={[]} /></Case>
  <Case label="mono" w={240}><Select label="Host" mono options={few} value="pve-02" /></Case>
  <Case label="long text" w={160}><Select label={LONG} options={few} value="long" /></Case>
</Spec>

<Spec name="MultiSelect">
  <Case label="nothing chosen" w={240}><MultiSelect label="Hosts" options={few} optional /></Case>
  <Case label="two chosen" w={240}><MultiSelect label="Hosts" options={few} value={['pve-01', 'pve-02']} hint="All of them get it" /></Case>
  <Case label="many" w={240}><MultiSelect label="Machines" options={many} value={many.slice(0, 9).map((o) => o.value)} /></Case>
  <Case label="disabled" w={240}><MultiSelect label="Hosts" options={few} value={['pve-01']} disabled /></Case>
  <Case label="no options" w={240}><MultiSelect label="Hosts" options={[]} /></Case>
</Spec>

<Spec name="Combobox">
  <Case label="empty" w={260}><Combobox label="Device" options={combo} /></Case>
  <Case label="chosen" w={260}><Combobox label="Device" options={combo} value="light.kitchen" allowCustom hint="Or type any name" /></Case>
  <Case label="long value" w={200}><Combobox label="Device" options={combo} value="sensor.long" /></Case>
  <Case label="error" w={260}><Combobox label="Device" options={combo} error="Choose a device." /></Case>
  <Case label="disabled" w={260}><Combobox label="Device" options={combo} value="light.hall" disabled /></Case>
  <Case label="many" w={260}><Combobox label="Machine" options={many} /></Case>
  <Case label="no options" w={260}><Combobox label="Machine" options={[]} emptyText="Nothing here yet" /></Case>
</Spec>

<Spec name="PeoplePicker">
  <Case label="empty" w={320}><PeoplePicker label="Share with" options={people} /></Case>
  <Case label="picked" w={320}><PeoplePicker label="Share with" options={people} value={['alex', 'family']} hint="They can open it" /></Case>
  <Case label="disabled" w={320}><PeoplePicker label="Share with" options={people} value={['alex']} disabled /></Case>
</Spec>

<Spec name="TagInput">
  <Case label="empty" w={280}><TagInput label="Tags" placeholder="Add a tag" /></Case>
  <Case label="with suggestions" w={280}><TagInput label="Groups" value={['grp-admins', 'grp-ops']} suggestions={['grp-family', 'grp-guests']} hint="Press Enter to add" /></Case>
  <Case label="many, long" w={280}><TagInput label="Groups" value={['a', 'grp-admins', 'grp-operators', LONG, 'x']} /></Case>
  <Case label="error" w={280}><TagInput label="Groups" value={['admins']} error="Groups start with grp-." /></Case>
  <Case label="disabled" w={280}><TagInput label="Groups" value={['grp-admins']} disabled /></Case>
</Spec>

<Spec name="NumberInput">
  <Case label="default" w={180}><NumberInput label="Cores" value={4} min={1} max={16} hint="Up to 16" /></Case>
  <Case label="hover" w={180} force="hover"><NumberInput label="Cores" value={4} /></Case>
  <Case label="at the limit" w={180}><NumberInput label="Memory" value={16} max={16} unit="GiB" /></Case>
  <Case label="error" w={180}><NumberInput label="Cores" value={99} error="The host has 16." /></Case>
  <Case label="disabled" w={180}><NumberInput label="Cores" value={4} disabled /></Case>
</Spec>

<Spec name="Slider">
  <Case label="default" w={280}><Slider label="Brightness" value={40} unit="%" /></Case>
  <Case label="focus" w={280} force="focus"><Slider label="Brightness" value={40} unit="%" /></Case>
  <Case label="marks" w={280}><Slider label="Memory" min={1} max={16} value={4} marks={['1', '4', '8', '16']} unit="GiB" /></Case>
  <Case label="ends" w={280}><Slider label="Empty" value={0} /><Slider label="Full" value={100} /></Case>
</Spec>

<Spec name="Checkbox">
  <Case label="off and on"><Checkbox label="Start with the host" /><Checkbox label="Start with the host" checked description="After a power cut too" /></Case>
  <Case label="hover" force="hover"><Checkbox label="Start with the host" /><Checkbox label="Start with the host" checked /></Case>
  <Case label="focus" force="focus"><Checkbox label="Start with the host" /></Case>
  <Case label="disabled"><Checkbox label="Off" disabled /><Checkbox label="On" checked disabled /></Case>
  <Case label="long" w={220}><Checkbox label={LONG} description={LONG} checked /></Case>
</Spec>

<Spec name="Switch">
  <Case label="off and on" w={280}><Switch label="Backups" /><Switch label="Backups" checked description="Every night at 3" /></Case>
  <Case label="hover" w={280} force="hover"><Switch label="Backups" /><Switch label="Backups" checked /></Case>
  <Case label="focus" w={280} force="focus"><Switch label="Backups" /></Case>
  <Case label="disabled" w={280}><Switch label="Off" disabled /><Switch label="On" checked disabled /></Case>
  <Case label="without label"><Switch label="Backups" hideLabel checked /></Case>
  <Case label="long" w={220}><Switch label={LONG} description={LONG} /></Case>
</Spec>

<Spec name="RadioGroup">
  <Case label="with descriptions" w={300}><RadioGroup label="Network" value="nat" options={[{ value: 'nat', label: 'Shared address', description: 'Only this host reaches it' }, { value: 'bridge', label: 'Own address', description: LONG }, { value: 'off', label: 'None', disabled: true }]} /></Case>
  <Case label="in a row"><RadioGroup inline label="Size" value="s" options={[{ value: 's', label: 'Small' }, { value: 'm', label: 'Medium' }, { value: 'l', label: 'Large', disabled: true }]} /></Case>
  <Case label="hover" force="hover"><RadioGroup value="s" options={[{ value: 's', label: 'Small' }, { value: 'm', label: 'Medium' }]} /></Case>
</Spec>

<Spec name="ChoiceGrid">
  <Case label="three columns" full><ChoiceGrid label="System" items={choices} value="a" columns={3} searchable filterByCategory /></Case>
  <Case label="one column" w={300}><ChoiceGrid label="System" items={choices} value="b" columns={1} /></Case>
  <Case label="hover" w={300} force="hover"><ChoiceGrid label="System" items={choices} value="b" columns={1} /></Case>
</Spec>

<Spec name="FilterBar">
  <Case label="with a filter" full><FilterBar fields={[{ key: 'status', label: 'Status', options: [{ value: 'running', label: 'Running' }, { value: 'stopped', label: 'Stopped' }] }, { key: 'name', label: 'Name' }]} bind:filters bind:search summary="{hits.length} of {rows.length}" /></Case>
  <Case label="narrow, many filters" w={340}><FilterBar fields={[{ key: 'name', label: 'Name' }]} filters={[1, 2, 3].map((i) => ({ field: 'name', op: 'contains' as const, value: i === 2 ? LONG : `value ${i}` }))} summary="2 of 40" /></Case>
</Spec>

<Spec name="FileDrop">
  <Case label="empty" w={360}><FileDrop label="Files" hint="Up to 100 MB" /></Case>
  <Case label="hover" w={360} force="hover"><FileDrop title="Drop a backup here or" /></Case>
  <Case label="with files" w={360}><FileDrop label="Files" files={[{ name: 'world.zip', size: '12 MB', progress: 40 }, { name: `${LONG}.zip`, size: '4 MB', state: 'Done', tone: 'success' }, { name: 'bad.exe', state: 'Not allowed', tone: 'danger' }]} /></Case>
</Spec>

<Spec name="SettingRow">
  <Case label="with controls" full>
    <SettingRow title="Backups" description="Every night at 3" note="Last one was 4 hours ago"><Switch label="Backups" hideLabel checked /></SettingRow>
    <SettingRow title="Host" description={LONG}><Select options={few} value="pve-01" aria-label="Host" /></SettingRow>
    <SettingRow title="Delete this machine"><Button variant="danger">Delete</Button></SettingRow>
  </Case>
  <Case label="narrow" w={280}><SettingRow title="Host" description={LONG}><Select options={few} value="pve-01" aria-label="Host" /></SettingRow></Case>
</Spec>

<Spec name="StickySaveBar">
  <Case label="changed" full><StickySaveBar dirty hotkey={false} onsave={noop} ondiscard={noop} summary="2 settings changed" /></Case>
  <Case label="saving" full><StickySaveBar dirty saving hotkey={false} onsave={noop} ondiscard={noop} /></Case>
  <Case label="error" full><StickySaveBar dirty hotkey={false} error="The server did not answer. Try again." onsave={noop} ondiscard={noop} /></Case>
  <Case label="narrow" w={320}><StickySaveBar dirty hotkey={false} error={LONG} onsave={noop} ondiscard={noop} /></Case>
</Spec>

<style>
  .line { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--space-3); align-items: start; }
</style>
