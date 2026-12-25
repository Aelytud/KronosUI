<script lang="ts" module>
  export type AccessPrincipalKind = 'user' | 'group';

  export interface AccessPrincipalOption {
    id: string;
    label: string;
    kind: AccessPrincipalKind;
    hint?: string;
    /** Address of a person, for the picture. */
    email?: string;
  }

  export interface AccessRolePreset {
    id: string;
    label: string;
    description?: string;
    permissions: string[];
    isCustom?: boolean;
  }

  export interface AccessScopeTarget {
    key: string;
    label: string;
    description?: string;
  }

  export interface AccessExtraFlag {
    key: string;
    label: string;
    description?: string;
  }

  export interface AccessGrantRow {
    id: string;
    kind: AccessPrincipalKind;
    principalId: string;
    label: string;
    description?: string;
    roleId?: string;
    roleLabel?: string;
    summary: string;
    permissions?: string[];
    targets?: string[];
    members?: string[];
    flags?: Record<string, boolean>;
  }

  export interface AccessGrantPayload {
    id?: string;
    kind: AccessPrincipalKind;
    principalId: string;
    description?: string;
    roleId?: string;
    permissions: string[];
    targets: string[];
    members: string[];
    flags: Record<string, boolean>;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { PermissionDef } from '../platform/rbac.js';
  import type { TableColumn } from '../platform/types.js';
  import Badge from './Badge.svelte';
  import Button from './Button.svelte';
  import Callout from './Callout.svelte';
  import Checkbox from './Checkbox.svelte';
  import Combobox from './Combobox.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import Drawer from './Drawer.svelte';
  import EmptyState from './EmptyState.svelte';
  import Input from './Input.svelte';
  import ListSkeleton from './ListSkeleton.svelte';
  import Panel from './Panel.svelte';
  import PermissionMatrix from './PermissionMatrix.svelte';
  import PeoplePicker from './PeoplePicker.svelte';
  import Person from './Person.svelte';
  import Segmented from './Segmented.svelte';
  import Table from './Table.svelte';

  /**
   * Unified per-resource access manager:
   * - Table of granted users/groups with role/permission summary
   * - Slide-over Drawer (size="md") for creating/editing grants
   * - Optional Role presets + PermissionMatrix OR flat target checkboxes (e.g. templates)
   * - Mandatory ConfirmDialog (danger) on every revoke/remove
   */
  interface Props {
    grants: AccessGrantRow[];
    principals?: AccessPrincipalOption[];
    allowFreePrincipal?: boolean;
    allowedKinds?: AccessPrincipalKind[];
    rolePresets?: AccessRolePreset[];
    permissions?: PermissionDef[];
    targets?: AccessScopeTarget[];
    targetsLabel?: string;
    allowMembers?: boolean;
    allowDescription?: boolean;
    extraFlags?: AccessExtraFlag[];
    canManage?: boolean;
    loading?: boolean;
    title?: string;
    description?: string;
    callout?: string;
    calloutWord?: string;
    addLabel?: string;
    drawerTitle?: string;
    drawerDescription?: string;
    principalPlaceholder?: string;
    emptyTitle?: string;
    emptyDescription?: string;
    aside?: Snippet;
    onsave: (payload: AccessGrantPayload) => Promise<void> | void;
    onremove: (grant: AccessGrantRow) => Promise<void> | void;
    class?: string;
  }

  let {
    grants,
    principals = [],
    allowFreePrincipal = false,
    allowedKinds = ['user', 'group'],
    rolePresets = [],
    permissions = [],
    targets = [],
    targetsLabel = 'Allowed resources',
    allowMembers = false,
    allowDescription = false,
    extraFlags = [],
    canManage = true,
    loading = false,
    title = 'Access',
    description,
    callout,
    calloutWord = 'Default deny',
    addLabel = 'Add access',
    drawerTitle = 'Resource access',
    drawerDescription = 'Choose who gets access and what they are allowed to do.',
    principalPlaceholder = 'Enter name...',
    emptyTitle = 'No access granted yet',
    emptyDescription = 'Add a user or group to grant access to this resource.',
    aside: headerAside,
    onsave,
    onremove,
    class: className = ''
  }: Props = $props();

  let drawerOpen = $state(false);
  let editingId = $state<string | null>(null);
  let kind = $state<AccessPrincipalKind>('user');
  let principalId = $state('');
  let grantDescription = $state('');
  let roleId = $state('');
  let selectedPerms = $state<string[]>([]);
  let selectedTargets = $state<string[]>([]);
  let members = $state<string[]>([]);
  let flags = $state<Record<string, boolean>>({});
  let saving = $state(false);

  let confirmTarget = $state<AccessGrantRow | null>(null);
  let removing = $state(false);

  const principalOptions = $derived(
    principals
      .filter((p) => p.kind === kind)
      .map((p) => ({ value: p.id, label: p.label, hint: p.hint, person: { kind: p.kind, email: p.email } }))
  );
  const people = $derived(
    principals
      .filter((p) => p.kind === 'user')
      .map((p) => ({ value: p.id, label: p.label, hint: p.hint, person: { kind: p.kind, email: p.email } }))
  );
  const emailOf = (g: AccessGrantRow) => principals.find((p) => p.kind === g.kind && p.id === g.principalId)?.email;

  const activePreset = $derived(rolePresets.find((r) => r.id === roleId) ?? null);
  const showMatrix = $derived(
    permissions.length > 0 && (rolePresets.length === 0 || Boolean(activePreset?.isCustom))
  );

  function openCreate(): void {
    editingId = null;
    kind = allowedKinds[0] ?? 'user';
    principalId = '';
    grantDescription = '';
    roleId = rolePresets[0]?.id ?? '';
    selectedPerms = rolePresets[0] ? [...rolePresets[0].permissions] : [];
    selectedTargets = [];
    members = [];
    flags = Object.fromEntries(extraFlags.map((f) => [f.key, false]));
    drawerOpen = true;
  }

  function openEdit(g: AccessGrantRow): void {
    editingId = g.id;
    kind = g.kind;
    principalId = g.principalId;
    grantDescription = g.description ?? '';
    roleId = g.roleId ?? rolePresets[0]?.id ?? '';
    selectedPerms = [...(g.permissions ?? [])];
    selectedTargets = [...(g.targets ?? [])];
    members = [...(g.members ?? [])];
    flags = Object.fromEntries(extraFlags.map((f) => [f.key, Boolean(g.flags?.[f.key])]));
    drawerOpen = true;
  }

  function handleRoleChange(nextRole: string): void {
    roleId = nextRole;
    const preset = rolePresets.find((r) => r.id === nextRole);
    if (preset && !preset.isCustom) {
      selectedPerms = [...preset.permissions];
    }
  }

  function toggleTarget(key: string, checked: boolean): void {
    selectedTargets = checked
      ? [...new Set([...selectedTargets, key])]
      : selectedTargets.filter((k) => k !== key);
  }

  const canSubmit = $derived.by(() => {
    if (!principalId.trim()) return false;
    if (showMatrix && selectedPerms.length === 0) return false;
    if (targets.length > 0 && selectedTargets.length === 0 && !allowMembers) return false;
    return true;
  });

  async function submit(): Promise<void> {
    if (!canSubmit) return;
    saving = true;
    try {
      await onsave({
        id: editingId ?? undefined,
        kind,
        principalId: principalId.trim(),
        description: allowDescription ? grantDescription.trim() || undefined : undefined,
        roleId: rolePresets.length > 0 ? roleId : undefined,
        permissions: selectedPerms,
        targets: selectedTargets,
        members,
        flags
      });
      drawerOpen = false;
    } finally {
      saving = false;
    }
  }

  async function confirmRemove(): Promise<void> {
    if (!confirmTarget) return;
    removing = true;
    try {
      await onremove(confirmTarget);
      confirmTarget = null;
    } finally {
      removing = false;
    }
  }

  const columns: TableColumn<AccessGrantRow>[] = [
    { key: 'label', label: 'User / Group', sortable: true, render: principalCell },
    { key: 'kind', label: 'Type', width: 100, render: kindCell },
    { key: 'summary', label: 'Access', render: summaryCell }
  ];
</script>

{#snippet principalCell(g: AccessGrantRow)}
  <Person name={g.label} sub={g.description} email={emailOf(g)} kind={g.kind} />
{/snippet}

{#snippet kindCell(g: AccessGrantRow)}
  {g.kind === 'group' ? 'Group' : 'User'}
{/snippet}

{#snippet summaryCell(g: AccessGrantRow)}
  <div class="u-ra-summary">
    {#if g.roleLabel}
      <Badge tone="neutral">{g.roleLabel}</Badge>
    {/if}
    <span>{g.summary}</span>
  </div>
{/snippet}

<Panel {title} pill={loading ? undefined : String(grants.length)} {loading} class={className}>
  {#snippet aside()}
    {#if headerAside}{@render headerAside()}{/if}
    {#if canManage && grants.length > 0}
      <Button size="sm" variant="primary" icon="plus" onclick={openCreate}>
        {addLabel}
      </Button>
    {/if}
  {/snippet}

  {#if description}
    <p class="u-ra-intro">{description}</p>
  {/if}

  {#if callout}
    <Callout tone="info" word={calloutWord}>{callout}</Callout>
  {/if}

  {#if loading && grants.length === 0}
    <ListSkeleton rows={3} />
  {:else if grants.length === 0}
    <EmptyState align="start" title={emptyTitle} description={emptyDescription}>
      {#snippet action()}
        {#if canManage}
          <Button size="sm" variant="primary" icon="plus" onclick={openCreate}>
            {addLabel}
          </Button>
        {/if}
      {/snippet}
    </EmptyState>
  {:else}
    <Table {columns} rows={grants} rowKey={(g) => g.id}>
      {#snippet rowActions(g)}
        {#if canManage}
          <Button size="sm" variant="ghost" onclick={() => openEdit(g)}>Edit</Button>
          <Button size="sm" variant="danger" onclick={() => (confirmTarget = g)}>Remove</Button>
        {/if}
      {/snippet}
    </Table>
  {/if}
</Panel>

<Drawer
  bind:open={drawerOpen}
  size="md"
  title={editingId ? `Edit ${drawerTitle.toLowerCase()}` : drawerTitle}
  description={drawerDescription}
>
  <div class="u-ra-form">
    {#if allowedKinds.length > 1 && !editingId}
      <Segmented
        value={kind}
        block
        items={allowedKinds.map((k) => ({ value: k, label: k === 'group' ? 'Group' : 'Person' }))}
        onchange={(v) => {
          kind = v === 'group' ? 'group' : 'user';
          principalId = '';
        }}
      />
    {/if}

    {#if principalOptions.length > 0}
      <Combobox
        label={kind === 'group' ? 'Group' : 'Person'}
        value={principalId || null}
        onchange={(v) => (principalId = v ?? '')}
        disabled={Boolean(editingId)}
        allowCustom={allowFreePrincipal}
        placeholder={kind === 'group' ? 'Search groups' : 'Name or username'}
        options={principalOptions}
      />
    {:else}
      <Input
        label={kind === 'group' ? 'Group name' : 'Username'}
        bind:value={principalId}
        disabled={Boolean(editingId)}
        placeholder={principalPlaceholder}
      />
    {/if}

    {#if allowDescription}
      <Input
        label="Description (optional)"
        bind:value={grantDescription}
        placeholder="Who belongs here or why access is granted"
      />
    {/if}

    {#if allowMembers && kind === 'group'}
      <PeoplePicker bind:value={members} options={people} allowCustom label="Also for these people, who are not in the group" />
    {/if}

    {#if rolePresets.length > 0}
      <div class="u-ra-field">
        <span class="u-field-label">Role</span>
        <Segmented
          value={roleId}
          block
          items={rolePresets.map((r) => ({ value: r.id, label: r.label }))}
          onchange={handleRoleChange}
        />
        {#if activePreset?.description}
          <p class="u-field-hint">{activePreset.description}</p>
        {/if}
      </div>
    {/if}

    {#if showMatrix}
      <PermissionMatrix {permissions} bind:selected={selectedPerms} />
    {/if}

    {#if targets.length > 0}
      <div class="u-ra-field">
        <span class="u-field-label">{targetsLabel}</span>
        <div class="u-ra-checks">
          {#each targets as t (t.key)}
            <Checkbox
              label={t.label}
              description={t.description}
              checked={selectedTargets.includes(t.key)}
              onchange={(checked) => toggleTarget(t.key, checked)}
            />
          {/each}
        </div>
      </div>
    {/if}

    {#if extraFlags.length > 0}
      <div class="u-ra-field">
        <span class="u-field-label">Options</span>
        <div class="u-ra-checks">
          {#each extraFlags as flag (flag.key)}
            <Checkbox
              label={flag.label}
              description={flag.description}
              checked={Boolean(flags[flag.key])}
              onchange={(checked) => {
                flags = { ...flags, [flag.key]: checked };
              }}
            />
          {/each}
        </div>
      </div>
    {/if}
  </div>

  {#snippet footer()}
    <Button variant="ghost" onclick={() => (drawerOpen = false)}>Cancel</Button>
    <Button variant="primary" disabled={!canSubmit} loading={saving} onclick={() => void submit()}>
      Save access
    </Button>
  {/snippet}
</Drawer>

<ConfirmDialog
  open={Boolean(confirmTarget)}
  tone="danger"
  title={`Remove access for ${confirmTarget?.label ?? ''}?`}
  description="They will immediately lose access to this resource."
  confirmLabel="Remove"
  loading={removing}
  onclose={() => (confirmTarget = null)}
  onconfirm={() => void confirmRemove()}
/>
