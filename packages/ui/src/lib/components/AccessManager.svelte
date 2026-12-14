<script lang="ts">
  import type { ApiClient } from '../platform/api.js';
  import { errorMessage } from '../platform/api.js';
  import {
    createRbacApi,
    type PermissionDef,
    type PermissionGroup
  } from '../platform/rbac.js';
  import { pushToast } from '../platform/toast.svelte.js';
  import Badge from './Badge.svelte';
  import Button from './Button.svelte';
  import Callout from './Callout.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import CopyValue from './CopyValue.svelte';
  import Dialog from './Dialog.svelte';
  import EmptyState from './EmptyState.svelte';
  import ErrorState from './ErrorState.svelte';
  import Icon from './Icon.svelte';
  import Input from './Input.svelte';
  import PermissionMatrix from './PermissionMatrix.svelte';
  import Skeleton from './Skeleton.svelte';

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
    description = 'Create permission groups matching your Authentik group names 1:1. Users inherit the union of permissions from every matching group.',
    class: className = ''
  }: Props = $props();

  const rbac = $derived(createRbacApi(api));

  let loading = $state(true);
  let error = $state<string | null>(null);
  let permissions = $state<PermissionDef[]>([]);
  let groups = $state<PermissionGroup[]>([]);
  let groupPrefix = $state('grp-');
  let adminGroups = $state<string[]>([]);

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

  function selectGroup(g: PermissionGroup | null): void {
    selectedName = g?.name ?? null;
    editDescription = g?.description ?? '';
    editPermissions = [...(g?.permissions ?? [])].sort();
    saveError = null;
  }

  $effect(() => {
    void load();
  });

  const filteredGroups = $derived.by(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) || (g.description ?? '').toLowerCase().includes(q)
    );
  });

  const selectedGroup = $derived(groups.find((g) => g.name === selectedName) ?? null);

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
    newGroupName = groupPrefix;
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
      pushToast({ title: `Group ${created.name} created`, tone: 'success' });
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
      <div class="u-panel"><div class="u-panel-body"><Skeleton lines={6} /></div></div>
      <div class="u-panel"><div class="u-panel-body"><Skeleton lines={10} /></div></div>
    </div>
  {:else if error}
    <ErrorState title="Could not load access configuration" description={error} onretry={load} />
  {:else}
    <div class="u-access-grid">
      <aside class="u-panel u-access-sidebar">
        <div class="u-panel-head">
          <div class="u-panel-heading">
            <h3 class="u-panel-title">Groups</h3>
            <span class="u-panel-pill">{groups.length}</span>
          </div>
          <div class="u-access-head-acts">
            <Button size="sm" variant="ghost" icon="refresh" label="Refresh" onclick={() => void load()} />
            {#if canManage}
              <Button size="sm" variant="ghost" icon="plus" onclick={openCreateDialog}>New group</Button>
            {/if}
          </div>
        </div>
        <div class="u-panel-body">
          <Input bind:value={search} placeholder="Filter groups…" icon="search" />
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
                <div class="u-access-item-top">
                  <span class="u-access-item-name u-mono">{grp.name}</span>
                  <span class="u-count">{grp.permissions.length}</span>
                </div>
                <div class="u-access-item-badges">
                  {#if grp.builtin}
                    <Badge tone="info">Built-in</Badge>
                  {:else if grp.autoDiscovered}
                    <Badge tone="warning">Auto-discovered</Badge>
                  {:else}
                    <Badge tone="neutral">Custom</Badge>
                  {/if}
                  {#if adminGroups.includes(grp.name)}
                    <Badge tone="success">Full admin</Badge>
                  {/if}
                </div>
              </button>
            {:else}
              <EmptyState title="No matching groups" description="Create a group or clear the filter." />
            {/each}
          </div>
          <p class="u-field-hint">
            Authentik groups starting with <code class="u-mono">{groupPrefix}*</code> are automatically discovered on first sign-in with zero permissions until configured here.
          </p>
        </div>
      </aside>

      <section class="u-panel u-access-detail">
        {#if selectedGroup}
          <div class="u-panel-head">
            <div class="u-panel-heading">
              <CopyValue value={selectedGroup.name} label="Authentik group name" />
              {#if selectedGroup.builtin}
                <Badge tone="info">Built-in</Badge>
              {:else if selectedGroup.autoDiscovered}
                <Badge tone="warning">Auto-discovered</Badge>
              {/if}
            </div>
            <div class="u-panel-aside">
              {#if canManage && !selectedGroup.builtin}
                <Button
                  size="sm"
                  variant="danger"
                  icon="trash"
                  onclick={() => (confirmDeleteOpen = true)}
                >
                  Delete
                </Button>
              {/if}
              {#if canManage}
                <Button
                  size="sm"
                  variant="primary"
                  icon="save"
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

            {#if selectedGroup.autoDiscovered}
              <Callout tone="info" word="Auto-discovered">
                This group was seen in an Authentik token and starts with no permissions. Assign permissions below and save.
              </Callout>
            {/if}

            <div class="u-access-meta-row">
              <Input
                bind:value={editDescription}
                label="Description"
                placeholder="Describe what members of this group can do"
                disabled={!canManage}
              />
            </div>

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

<Dialog bind:open={createOpen} title="Create permission group">
  <form class="u-access-form" onsubmit={(e) => void handleCreate(e)}>
    {#if createError}
      <Callout tone="danger" word="Error">{createError}</Callout>
    {/if}
    <Input
      bind:value={newGroupName}
      label="Authentik group name"
      placeholder="{groupPrefix}operators"
      hint="Must match the exact group name in Authentik (case-sensitive)."
    />
    <Input
      bind:value={newGroupDescription}
      label="Description"
      placeholder="Operators with read and control access"
    />
    <div class="u-access-form-actions">
      <Button variant="ghost" onclick={() => (createOpen = false)}>Cancel</Button>
      <Button type="submit" variant="primary" loading={creating}>Create group</Button>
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
