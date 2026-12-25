<script lang="ts">
  import type { ApiClient } from '../platform/api.js';
  import { errorMessage } from '../platform/api.js';
  import {
    createRbacApi,
    groupOptions,
    type PermissionDef,
    type PermissionGroup,
    type RbacDirectoryResponse
  } from '../platform/rbac.js';
  import { pushToast } from '../platform/toast.svelte.js';
  import Button from './Button.svelte';
  import RefreshButton from './RefreshButton.svelte';
  import Callout from './Callout.svelte';
  import Combobox from './Combobox.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import Dialog from './Dialog.svelte';
  import EmptyState from './EmptyState.svelte';
  import ErrorState from './ErrorState.svelte';
  import Icon from './Icon.svelte';
  import Input from './Input.svelte';
  import PermissionMatrix from './PermissionMatrix.svelte';
  import Person from './Person.svelte';
  import ListSkeleton from './ListSkeleton.svelte';

  interface Props {
    api: ApiClient;
    canManage?: boolean;
    title?: string;
    description?: string;
    class?: string;
  }

  let {
    api,
    canManage = false,
    title,
    description = 'Groups have the same names as in Authentik. People can do everything that any of their groups allows.',
    class: className = ''
  }: Props = $props();

  const rbac = $derived(createRbacApi(api));

  let loading = $state(true);
  let error = $state<string | null>(null);
  let permissions = $state<PermissionDef[]>([]);
  let groups = $state<PermissionGroup[]>([]);
  let groupPrefix = $state('grp-');
  let adminGroups = $state<string[]>([]);
  let directory = $state<RbacDirectoryResponse | null>(null);

  let search = $state('');
  let selectedName = $state<string | null>(null);
  let editDescription = $state('');
  let editPermissions = $state<string[]>([]);
  let saving = $state(false);
  let saveError = $state<string | null>(null);

  let createOpen = $state(false);
  let newGroupName = $state('');
  let newGroupDescription = $state('');
  let creating = $state(false);
  let createError = $state<string | null>(null);

  let confirmDeleteOpen = $state(false);
  let deleting = $state(false);

  async function load(): Promise<void> {
    loading = true;
    error = null;
    try {
      const [permRes, groupRes] = await Promise.all([rbac.listPermissions(), rbac.listGroups()]);
      permissions = permRes.permissions;
      groups = groupRes.groups;
      groupPrefix = groupRes.groupPrefix || permRes.groupPrefix || 'grp-';
      adminGroups = groupRes.adminGroups;
      if (!selectedName || !groups.some((g) => g.name === selectedName)) {
        selectGroup(groups[0] ?? null);
      } else {
        const current = groups.find((g) => g.name === selectedName) ?? null;
        if (current) selectGroup(current);
      }
    } catch (err) {
      error = errorMessage(err);
    } finally {
      loading = false;
    }
  }

  /** Optional: without it groups are typed in and members stay unknown. */
  async function loadDirectory(): Promise<void> {
    const res = await rbac.directory().catch(() => null);
    directory = res?.available ? res : null;
  }

  function selectGroup(g: PermissionGroup | null): void {
    selectedName = g?.name ?? null;
    editDescription = g?.description ?? '';
    editPermissions = [...(g?.permissions ?? [])].sort();
    saveError = null;
  }

  $effect(() => {
    void load();
    void loadDirectory();
  });

  /** Groups of the identity provider that are not in the list yet. */
  const newGroups = $derived(directory ? groupOptions(directory).filter((o) => !groups.some((g) => g.name === o.value)) : []);
  const members = $derived(directory?.users.filter((u) => selectedName !== null && u.groups.includes(selectedName)) ?? []);
  const unknown = $derived(directory !== null && selectedName !== null && !directory.groups.includes(selectedName));

  const filteredGroups = $derived.by(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) || (g.description ?? '').toLowerCase().includes(q)
    );
  });

  const selectedGroup = $derived(groups.find((g) => g.name === selectedName) ?? null);

  /** One quiet line instead of a row of coloured tags: where the group comes from and what it can do. */
  async function copyName(name: string): Promise<void> {
    await navigator.clipboard?.writeText(name);
    pushToast({ title: 'Group name copied', tone: 'success' });
  }

  function groupLine(g: PermissionGroup): string {
    const origin = g.builtin ? 'Built-in' : g.autoDiscovered ? 'Seen at sign-in' : 'Custom';
    const admin = adminGroups.includes(g.name);
    const n = g.permissions.length;
    const reach = admin ? 'full admin' : n === 0 ? 'no permissions yet' : `${n} permission${n === 1 ? '' : 's'}`;
    return `${origin} · ${reach}`;
  }

  const dirty = $derived.by(() => {
    if (!selectedGroup) return false;
    const descChanged = editDescription.trim() !== (selectedGroup.description ?? '').trim();
    const a = [...selectedGroup.permissions].sort();
    const b = [...editPermissions].sort();
    return descChanged || a.length !== b.length || a.some((val, idx) => val !== b[idx]);
  });

  async function saveGroup(): Promise<void> {
    if (!selectedGroup || !canManage) return;
    saving = true;
    saveError = null;
    try {
      const updated = await rbac.upsertGroup(selectedGroup.name, {
        description: editDescription.trim() || null,
        permissions: editPermissions
      });
      groups = groups.map((g) => (g.name === updated.name ? updated : g));
      selectGroup(updated);
      pushToast({ title: `Saved ${updated.name}`, tone: 'success' });
    } catch (err) {
      saveError = errorMessage(err);
    } finally {
      saving = false;
    }
  }

  function openCreateDialog(): void {
    newGroupName = directory ? '' : groupPrefix;
    void loadDirectory();
    newGroupDescription = '';
    createError = null;
    createOpen = true;
  }

  async function handleCreate(e: Event): Promise<void> {
    e.preventDefault();
    const name = newGroupName.trim();
    if (!name) {
      createError = 'Group name is required.';
      return;
    }
    creating = true;
    createError = null;
    try {
      const created = await rbac.upsertGroup(name, {
        description: newGroupDescription.trim() || null,
        permissions: []
      });
      const exists = groups.some((g) => g.name === created.name);
      groups = exists
        ? groups.map((g) => (g.name === created.name ? created : g))
        : [...groups, created];
      createOpen = false;
      selectGroup(created);
      pushToast({ title: `Added ${created.name}`, tone: 'success' });
    } catch (err) {
      createError = errorMessage(err);
    } finally {
      creating = false;
    }
  }

  async function handleDelete(): Promise<void> {
    if (!selectedGroup || selectedGroup.builtin || !canManage) return;
    deleting = true;
    try {
      await rbac.deleteGroup(selectedGroup.name);
      const removed = selectedGroup.name;
      groups = groups.filter((g) => g.name !== removed);
      confirmDeleteOpen = false;
      selectGroup(groups[0] ?? null);
      pushToast({ title: `Deleted ${removed}`, tone: 'info' });
    } catch (err) {
      saveError = errorMessage(err);
      confirmDeleteOpen = false;
    } finally {
      deleting = false;
    }
  }
</script>

<div class={['u-access', className].filter(Boolean).join(' ')}>
  {#if title}
    <!-- The page header usually says this already; only show it when asked for. -->
    <div class="u-access-intro">
      <div>
        <h2 class="u-section-title">{title}</h2>
        <p class="u-page-desc">{description}</p>
      </div>
    </div>
  {/if}

  {#if loading}
    <div class="u-access-grid">
      <div class="u-panel"><div class="u-panel-body"><ListSkeleton rows={4} value={false} /></div></div>
      <div class="u-panel"><div class="u-panel-body"><ListSkeleton rows={5} /></div></div>
    </div>
  {:else if error}
    <ErrorState title="Could not load access configuration" description={error} onretry={load} />
  {:else}
    <div class="u-access-grid">
      <aside class="u-panel has-head u-access-sidebar">
        <div class="u-panel-head">
          <h3 class="u-panel-title">Groups <span class="u-access-count">{groups.length}</span></h3>
          <div class="u-access-head-acts">
            <RefreshButton size="sm" variant="ghost" onrefresh={async () => { await Promise.all([load(), loadDirectory()]); return error === null; }} />
            {#if canManage}
              <Button size="sm" variant="ghost" icon="plus" onclick={openCreateDialog}>Add group</Button>
            {/if}
          </div>
        </div>
        <div class="u-panel-body">
          {#if groups.length > 6}
            <Input bind:value={search} placeholder="Filter groups…" icon="search" />
          {/if}
          <div class="u-access-list" role="listbox" aria-label="Permission groups">
            {#each filteredGroups as grp (grp.name)}
              {@const active = grp.name === selectedName}
              <button
                type="button"
                role="option"
                aria-selected={active}
                class={['u-access-item', active ? 'is-active' : ''].filter(Boolean).join(' ')}
                onclick={() => selectGroup(grp)}
              >
                <span class="u-access-item-name">{grp.name}</span>
                <span class="u-access-item-line">{groupLine(grp)}</span>
              </button>
            {:else}
              {#if groups.length === 0}
                <EmptyState
                  align="start"
                  title="No groups yet"
                  description={`People get permissions through groups named like their Authentik groups. Groups starting with ${groupPrefix} appear here after their first sign-in.`}
                />
              {:else}
                <EmptyState align="start" title="No group matches" description="Clear the filter to see all groups." />
              {/if}
            {/each}
          </div>
        </div>
      </aside>

      <section class="u-panel has-head u-access-detail">
        {#if selectedGroup}
          <div class="u-panel-head u-access-detail-head">
            <div class="u-access-title">
              <h3 class="u-panel-title">
                {selectedGroup.name}
                <Button size="sm" variant="ghost" icon="copy" label="Copy group name" onclick={() => void copyName(selectedGroup.name)} />
              </h3>
              <p class="u-access-item-line">{groupLine(selectedGroup)}</p>
            </div>
            <div class="u-panel-aside">
              {#if canManage && !selectedGroup.builtin}
                <Button size="sm" variant="ghost" icon="trash" onclick={() => (confirmDeleteOpen = true)}>Delete</Button>
              {/if}
              {#if canManage}
                <Button
                  size="sm"
                  variant="primary"
                  disabled={!dirty || saving}
                  loading={saving}
                  onclick={() => void saveGroup()}
                >
                  Save changes
                </Button>
              {/if}
            </div>
          </div>
          <div class="u-panel-body">
            {#if saveError}
              <Callout tone="danger" word="Save failed">{saveError}</Callout>
            {/if}

            {#if selectedGroup.autoDiscovered && selectedGroup.permissions.length === 0}
              <p class="u-access-note">Someone signed in with this Authentik group. It can do nothing until you choose what below and save.</p>
            {/if}

            <div class="u-access-meta-row">
              <Input
                bind:value={editDescription}
                label="Description"
                placeholder="Describe what members of this group can do"
                disabled={!canManage}
              />
            </div>

            {#if unknown}
              <p class="u-access-note">Authentik has no group with this name, so nobody gets these permissions.</p>
            {:else if directory}
              <div class="u-field">
                <span class="u-field-label">Members</span>
                {#if members.length}
                  <ul class="u-people-list">
                    {#each members as m (m.uid)}<li><Person name={m.name || m.username} sub={m.access ? m.username : 'Cannot open this app yet'} email={m.email} /></li>{/each}
                  </ul>
                {:else}
                  <p class="u-field-hint">Nobody is in this group. Members are managed in Authentik.</p>
                {/if}
              </div>
            {/if}

            <PermissionMatrix
              {permissions}
              bind:selected={editPermissions}
              disabled={!canManage}
            />
          </div>
        {:else}
          <div class="u-panel-body">
            <EmptyState
              title="Select a group"
              description="Choose a group on the left to inspect or edit its permissions."
            />
          </div>
        {/if}
      </section>
    </div>
  {/if}
</div>

<Dialog bind:open={createOpen} title="Add a group">
  <form class="u-access-form" onsubmit={(e) => void handleCreate(e)}>
    {#if createError}
      <Callout tone="danger" word="Error">{createError}</Callout>
    {/if}
    {#if directory}
      <Combobox
        value={newGroupName || null}
        onchange={(v) => (newGroupName = v ?? '')}
        options={newGroups}
        label="Authentik group"
        placeholder="Search groups"
        emptyText="No other group matches"
      />
    {:else}
      <Input
        bind:value={newGroupName}
        label="Authentik group name"
        placeholder="{groupPrefix}operators"
        hint="Must match the exact group name in Authentik (case-sensitive)."
      />
    {/if}
    <Input
      bind:value={newGroupDescription}
      label="Description"
      placeholder="Operators with read and control access"
    />
    <div class="u-access-form-actions">
      <Button variant="ghost" onclick={() => (createOpen = false)}>Cancel</Button>
      <Button type="submit" variant="primary" loading={creating}>Add group</Button>
    </div>
  </form>
</Dialog>

<ConfirmDialog
  bind:open={confirmDeleteOpen}
  title="Delete group {selectedGroup?.name ?? ''}?"
  description="Users who only have permissions through this group will immediately lose them."
  confirmLabel="Delete group"
  tone="danger"
  loading={deleting}
  onconfirm={() => void handleDelete()}
/>
