<script lang="ts">
  import {
    applyFilters,
    Button,
    CodeEditor,
    ColorPicker,
    Combobox,
    ContextMenu,
    DiffView,
    Drawer,
    EnergyFlow,
    LogoImage,
    PeoplePicker,
    ResourceAccess,
    FilterBar,
    Input,
    KeyValueEditor,
    Panel,
    Popover,
    Status,
    Table,
    TagInput,
    ToastViewport,
    Wizard,
    pushToast,
    type ActiveFilter,
    type KeyValueRow,
    type TableColumn
  } from '$lib';

  /* Kit playground for the overlay, input and editor components. */
  interface Host {
    id: string;
    name: string;
    node: string;
    status: string;
    cpu: number;
  }
  const hosts: Host[] = [
    { id: 'h1', name: 'gitlab', node: 'pve-01', status: 'running', cpu: 34 },
    { id: 'h2', name: 'vaultwarden', node: 'pve-01', status: 'running', cpu: 3 },
    { id: 'h3', name: 'minecraft-smp', node: 'pve-02', status: 'stopped', cpu: 0 },
    { id: 'h4', name: 'jellyfin', node: 'pve-02', status: 'running', cpu: 61 },
    { id: 'h5', name: 'backup-runner', node: 'pve-03', status: 'failed', cpu: 0 }
  ];
  const columns: TableColumn<Host>[] = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'node', label: 'Node', mono: true },
    { key: 'status', label: 'Status' },
    { key: 'cpu', label: 'CPU %', num: true, sortable: true }
  ];
  let filters = $state<ActiveFilter[]>([]);
  let search = $state('');
  let selection = $state<(string | number)[]>([]);
  const shown = $derived(applyFilters(hosts, filters, (r, f) => (r as unknown as Record<string, unknown>)[f], search, ['name', 'node']));

  let entity = $state<string | null>('light.kitchen');
  let tags = $state(['grp-admins', 'grp-ops']);
  let color = $state<string | undefined>(undefined); // ColorPicker fills in its default
  let env = $state<KeyValueRow[]>([
    { key: 'SERVER_JARFILE', value: 'server.jar', fixedKey: true, description: 'Jar to start' },
    { key: 'RCON_PASSWORD', value: 'hunter2', secret: true },
    { key: 'MAX_PLAYERS', value: '20' }
  ]);
  const original = 'server:\n  port: 25565\n  motd: "Welcome"\n  # comment\n  whitelist: true\nworld:\n  seed: 12345\n  difficulty: normal';
  let code = $state(original);
  let drawer = $state(false);
  let wizStep = $state(0);
  let wizName = $state('');

  const people = [
    { value: 'alex', label: 'Alex Berg', hint: 'alex', person: { kind: 'user' as const } },
    { value: 'sam', label: 'Sam Roth', hint: 'sam, cannot open this app yet', person: { kind: 'user' as const } },
    { value: 'family', label: 'family', hint: '4 members', person: { kind: 'group' as const } }
  ];
  let picked = $state(['alex']);
</script>

<ToastViewport />
  <Panel title="EnergyFlow">
    <EnergyFlow
      sources={[
        { id: 's1', name: 'Roof south', watts: 3120, kind: 'solar' },
        { id: 's2', name: 'Garage', watts: 640, kind: 'solar' },
        { id: 'b1', name: 'House battery', watts: 0, kind: 'battery', level: 100, detail: 'Full' },
        { id: 'g', name: 'Grid', watts: 0, kind: 'grid' }
      ]}
      uses={[
        { id: 'u1', name: 'Heat pump', watts: 1180, kind: 'use' },
        { id: 'u2', name: 'Rack UPS', watts: 124, kind: 'use', level: 98, detail: 'On mains' },
        { id: 'u3', name: 'Everything else', watts: 310, kind: 'rest' },
        { id: 'b2', name: 'Garage battery', watts: 1450, kind: 'battery', level: 43, detail: 'full in 3 h' },
        { id: 'g2', name: 'Sold to the grid', watts: 696, kind: 'grid' }
      ]}
    />
  </Panel>
  <Panel title="People"><PeoplePicker label="Share with" options={people} bind:value={picked} /></Panel>
  <Panel title="Logos"><LogoImage size={28} box={48} icon="monitor" /><LogoImage sources={['/logo.svg']} size={28} box={48} /></Panel>
  <ResourceAccess title="Access" grants={[{ id: '1', kind: 'user', principalId: 'alex', label: 'Alex Berg', description: 'alex', summary: 'May use it' }, { id: '2', kind: 'group', principalId: 'family', label: 'family', summary: 'May use it' }]} principals={people.map((p) => ({ id: p.value, label: p.label, hint: p.hint, kind: p.person.kind }))} onsave={() => {}} onremove={() => {}} />

<div class="kit-wrap">
  <h1 class="u-type-title">Kit components</h1>

  <Panel title="FilterBar + Table selection">
    <FilterBar
      fields={[
        { key: 'status', label: 'Status', options: [{ value: 'running', label: 'Running' }, { value: 'stopped', label: 'Stopped' }, { value: 'failed', label: 'Failed' }] },
        { key: 'node', label: 'Node' }
      ]}
      bind:filters
      bind:search
      summary={`${shown.length} of ${hosts.length}`}
    />
    <Table {columns} rows={shown} selectable bind:selection>
      {#snippet bulkActions(sel)}
        <Button size="sm" onclick={() => pushToast({ title: `Restart ${sel.length}` })}>Restart</Button>
        <Button size="sm" variant="danger">Stop</Button>
      {/snippet}
    </Table>
  </Panel>

  <Panel title="Inputs">
    <div class="kit-inputs">
      <Combobox
        label="Entity"
        bind:value={entity}
        allowCustom
        options={[
          { value: 'light.kitchen', label: 'Kitchen ceiling', hint: 'light.kitchen', group: 'Lights' },
          { value: 'light.hall', label: 'Hallway', hint: 'light.hall', group: 'Lights' },
          { value: 'sensor.temp_living', label: 'Living room temperature', hint: 'sensor.temp_living', group: 'Sensors' },
          { value: 'switch.coffee', label: 'Coffee machine', hint: 'switch.coffee', group: 'Switches' }
        ]}
      />
      <TagInput label="Allowed groups" bind:value={tags} validate={(v) => (v.startsWith('grp-') ? null : 'Groups start with grp-')} />
      <div class="u-field"><span class="u-field-label">Light colour</span><ColorPicker bind:value={color} /></div>
      <div class="u-field">
        <span class="u-field-label">Popover</span>
        <Popover label="Quick settings">
          {#snippet trigger({ toggle, open, id })}
            <Button onclick={toggle} aria-expanded={open} aria-controls={id}>Quick settings</Button>
          {/snippet}
          {#snippet children({ close })}
            <Input label="Name" value="gitlab" />
            <Button size="sm" variant="primary" onclick={close}>Done</Button>
          {/snippet}
        </Popover>
      </div>
    </div>
  </Panel>

  <Panel title="KeyValueEditor">
    <KeyValueEditor bind:rows={env} />
  </Panel>

  <Panel title="CodeEditor + DiffView">
    <CodeEditor bind:value={code} language="yaml" height="220px" errorLines={[7]} onsave={() => pushToast({ title: 'Saved' })} />
    <DiffView before={original} after={code} />
  </Panel>

  <Panel title="ContextMenu + Drawer">
    <ContextMenu
      items={[
        { label: 'Open', shortcut: 'enter', onSelect: () => (drawer = true) },
        { label: 'Rename' },
        { separator: true },
        { label: 'Delete', danger: true, onSelect: () => pushToast({ title: 'Deleted', tone: 'danger' }) }
      ]}
    >
      <div data-testid="ctx" class="kit-ctx" tabindex="0" role="button">
        Right-click me (or Shift+F10). <Status tone="success">Running</Status>
      </div>
    </ContextMenu>
    <Drawer bind:open={drawer} title="gitlab" description="pve-01 · 10.0.10.21">
      <p>Details go here.</p>
      {#snippet footer()}<Button variant="primary" onclick={() => (drawer = false)}>Close</Button>{/snippet}
    </Drawer>
  </Panel>

  <Panel title="Wizard">
    <Wizard
      bind:current={wizStep}
      steps={[
        { id: 'a', label: 'Basics', hint: 'Name and owner', validate: () => (wizName.trim() ? null : 'Give the server a name.') },
        { id: 'b', label: 'Resources', hint: 'CPU, memory, disk' },
        { id: 'c', label: 'Review' }
      ]}
      onfinish={() => void pushToast({ title: 'Created', tone: 'success' })}
    >
      {#snippet step(s)}
        {#if s.id === 'a'}<Input label="Name" bind:value={wizName} />{:else}<p class="u-muted">Step {s.label}</p>{/if}
      {/snippet}
    </Wizard>
  </Panel>
</div>

<style>
  .kit-wrap { padding: var(--space-6); display: flex; flex-direction: column; gap: var(--space-6); max-width: 1100px; }
  .kit-inputs { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); }
  .kit-ctx { padding: var(--space-6); border-radius: var(--radius-md); background: var(--bg-200); }
</style>
