<script lang="ts">
  import type { ApiClient } from '../platform/api.js';
  import { errorMessage } from '../platform/api.js';
  import { createRbacApi, type PermissionDef } from '../platform/rbac.js';
  import { pushToast } from '../platform/toast.svelte.js';
  import {
    createTokensApi,
    type ApiTokenRecord
  } from '../platform/tokens.js';
  import type { SelectOption, TableColumn } from '../platform/types.js';
  import Button from './Button.svelte';
  import RefreshButton from './RefreshButton.svelte';
  import Callout from './Callout.svelte';
  import CodeBlock from './CodeBlock.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import CopyValue from './CopyValue.svelte';
  import Dialog from './Dialog.svelte';
  import EmptyState from './EmptyState.svelte';
  import ErrorState from './ErrorState.svelte';
  import Input from './Input.svelte';
  import PermissionMatrix from './PermissionMatrix.svelte';
  import RadioGroup from './RadioGroup.svelte';
  import Select from './Select.svelte';
  import Skeleton from './Skeleton.svelte';
  import Table from './Table.svelte';

  interface Props {
    api: ApiClient;
    userPermissions?: string[];
    isAdmin?: boolean;
    samplePath?: string;
    title?: string;
    description?: string;
    class?: string;
  }

  let {
    api,
    userPermissions = [],
    isAdmin = false,
    samplePath = '/api/v1/auth/me',
    title,
    description = 'Tokens let scripts and other apps act as you. Each one can be limited and set to expire.',
    class: className = ''
  }: Props = $props();

  const tokensClient = $derived(createTokensApi(api));
  const rbacClient = $derived(createRbacApi(api));

  let loading = $state(true);
  let error = $state<string | null>(null);
  let tokens = $state<ApiTokenRecord[]>([]);
  let allPermissions = $state<PermissionDef[]>([]);

  let createdToken = $state<string | null>(null);
  let createdRecord = $state<ApiTokenRecord | null>(null);

  let createOpen = $state(false);
  let tokenName = $state('');
  let expiryDays = $state('90');
  let scopeMode = $state('full');
  let selectedScopes = $state<string[]>([]);
  let creating = $state(false);
  let createError = $state<string | null>(null);

  let revokeTarget = $state<ApiTokenRecord | null>(null);
  let revoking = $state(false);

  const expiryOptions: SelectOption[] = [
    { value: 'never', label: 'Never expires' },
    { value: '7', label: '7 days' },
    { value: '30', label: '30 days' },
    { value: '90', label: '90 days' },
    { value: '365', label: '365 days' }
  ];

  const scopeModeOptions = [
    {
      value: 'full',
      label: 'Full account access',
      description: 'Inherits all permissions of your account.'
    },
    {
      value: 'scoped',
      label: 'Custom scopes',
      description: 'Restrict this token to a specific subset of permissions.'
    }
  ];

  const availablePermissions = $derived.by<PermissionDef[]>(() => {
    if (isAdmin || userPermissions.includes('*')) {
      return allPermissions;
    }
    const held = new Set(userPermissions);
    return allPermissions.filter((p) => held.has(p.key));
  });

  const sampleOrigin = $derived(
    typeof window !== 'undefined' ? window.location.origin : 'https://app.example.com'
  );

  const sampleCurl = $derived(
    createdToken
      ? `curl -H "Authorization: Bearer ${createdToken}" "${sampleOrigin}${samplePath.startsWith('/') ? samplePath : `/${samplePath}`}"`
      : ''
  );

  async function load(): Promise<void> {
    loading = true;
    error = null;
    try {
      const [tokRes, permRes] = await Promise.all([
        tokensClient.list(),
        rbacClient.listPermissions().catch(() => ({ permissions: [], groupPrefix: 'grp-' }))
      ]);
      tokens = tokRes?.tokens ?? [];
      allPermissions = permRes?.permissions ?? [];
    } catch (err) {
      error = errorMessage(err);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    void load();
  });

  function openCreate(): void {
    tokenName = '';
    expiryDays = '90';
    scopeMode = 'full';
    selectedScopes = [];
    createError = null;
    createOpen = true;
  }

  async function handleCreate(e: Event): Promise<void> {
    e.preventDefault();
    const name = tokenName.trim();
    if (!name) {
      createError = 'Token name is required.';
      return;
    }
    if (scopeMode === 'scoped' && selectedScopes.length === 0) {
      createError = 'Select at least one permission scope, or choose full account access.';
      return;
    }
    creating = true;
    createError = null;
    try {
      const expiresInDays = expiryDays === 'never' ? null : Number.parseInt(expiryDays, 10);
      const res = await tokensClient.create({
        name,
        scopes: scopeMode === 'scoped' ? [...selectedScopes] : null,
        expiresInDays: Number.isFinite(expiresInDays) ? expiresInDays : null
      });
      createdToken = res.token;
      createdRecord = res.record;
      tokens = [res.record, ...tokens];
      createOpen = false;
      pushToast({ title: `Created token ${res.record.name}`, tone: 'success' });
    } catch (err) {
      createError = errorMessage(err);
    } finally {
      creating = false;
    }
  }

  async function handleRevoke(): Promise<void> {
    if (!revokeTarget) return;
    revoking = true;
    const target = revokeTarget;
    try {
      await tokensClient.revoke(target.id);
      tokens = tokens.filter((t) => t.id !== target.id);
      revokeTarget = null;
      pushToast({ title: `Revoked ${target.name}`, tone: 'info' });
    } catch (err) {
      pushToast({ title: errorMessage(err), tone: 'danger' });
      revokeTarget = null;
    } finally {
      revoking = false;
    }
  }

  function isExpired(row: ApiTokenRecord): boolean {
    if (!row.expiresAt) return false;
    const ms = Date.parse(row.expiresAt);
    return Number.isFinite(ms) && ms <= Date.now();
  }

  function formatDate(iso?: string | null): string {
    if (!iso) return 'Never';
    return iso.slice(0, 10);
  }

  /** "3 days ago", "in 2 months": how people talk about token dates. The exact date is the title. */
  function relative(iso?: string | null): string {
    if (!iso) return 'Never';
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return iso;
    const diff = ms - Date.now();
    const abs = Math.abs(diff);
    const steps: [number, Intl.RelativeTimeFormatUnit][] = [
      [60_000, 'second'],
      [3_600_000, 'minute'],
      [86_400_000, 'hour'],
      [30 * 86_400_000, 'day'],
      [365 * 86_400_000, 'month']
    ];
    const div: Record<string, number> = { second: 1000, minute: 60_000, hour: 3_600_000, day: 86_400_000, month: 30 * 86_400_000, year: 365 * 86_400_000 };
    const unit = steps.find(([limit]) => abs < limit)?.[1] ?? 'year';
    return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(Math.round(diff / div[unit]!), unit);
  }

  type TokenRow = ApiTokenRecord & Record<string, unknown>;

  const columns: TableColumn<TokenRow>[] = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'tokenPrefix', label: 'Starts with', mono: true, muted: true, text: (r) => r.tokenPrefix },
    { key: 'scopes', label: 'Can do', render: scopeCell },
    { key: 'expiresAt', label: 'Expires', render: expiryCell },
    { key: 'lastUsedAt', label: 'Last used', muted: true, render: lastUsedCell },
    { key: 'createdAt', label: 'Created', muted: true, render: createdCell }
  ];
</script>

{#snippet lastUsedCell(row: TokenRow)}
  <span title={row.lastUsedAt ? formatDate(row.lastUsedAt) : undefined}>{relative(row.lastUsedAt)}</span>
{/snippet}

{#snippet createdCell(row: TokenRow)}
  <span title={formatDate(row.createdAt)}>{relative(row.createdAt)}</span>
{/snippet}

{#snippet scopeCell(row: TokenRow)}
  {#if row.scopes && row.scopes.length > 0}
    <span title={row.scopes.join(', ')}>{row.scopes.length} {row.scopes.length === 1 ? 'permission' : 'permissions'}</span>
  {:else}
    <span>Everything you can</span>
  {/if}
{/snippet}

{#snippet expiryCell(row: TokenRow)}
  {#if isExpired(row)}
    <span class="u-token-expired" title={formatDate(row.expiresAt)}>Expired {relative(row.expiresAt)}</span>
  {:else if row.expiresAt}
    <span title={formatDate(row.expiresAt)}>{relative(row.expiresAt)}</span>
  {:else}
    <span class="u-muted">Never</span>
  {/if}
{/snippet}

<div class={['u-access', className].filter(Boolean).join(' ')}>
  <div class="u-token-bar">
    <div>
      {#if title}<h2 class="u-section-title">{title}</h2>{/if}
      <p class="u-page-desc">{description}</p>
    </div>
    <div class="u-access-intro-actions">
      <a class="u-btn u-btn-sm u-btn-ghost" href="/api/v1/openapi.json" target="_blank" rel="noreferrer">API reference</a>
      <RefreshButton size="sm" variant="ghost" onrefresh={load} />
      <Button size="sm" variant="primary" icon="plus" onclick={openCreate}>Create token</Button>
    </div>
  </div>

  {#if createdToken}
    <Callout
      tone="success"
      word="Copy token now"
      ondismiss={() => {
        createdToken = null;
        createdRecord = null;
      }}
    >
      <div class="u-token-reveal">
        <p>
          This plaintext secret for <strong>{createdRecord?.name ?? 'API token'}</strong> will not be shown again:
        </p>
        <CopyValue value={createdToken} label="Copy Bearer token" />
        <CodeBlock code={sampleCurl} />
      </div>
    </Callout>
  {/if}

  {#if loading}
    <Skeleton lines={5} />
  {:else if error}
    <ErrorState title="Could not load API tokens" description={error} onretry={load} />
  {:else}
    <Table {columns} rows={tokens as TokenRow[]} rowKey={(r) => r.id}>
      {#snippet rowActions(row)}
        <Button size="sm" variant="ghost" onclick={() => (revokeTarget = row)}>Revoke</Button>
      {/snippet}
      {#snippet empty()}
        <EmptyState
          title="No API tokens created"
          description="Create a Bearer token for scripts, external integrations, or AI assistants."
        >
          {#snippet action()}
            <Button size="sm" variant="primary" icon="plus" onclick={openCreate}>
              Create token
            </Button>
          {/snippet}
        </EmptyState>
      {/snippet}
    </Table>
  {/if}
</div>

<Dialog bind:open={createOpen} title="Create API token" maxWidth="680px">
  <form class="u-access-form" onsubmit={(e) => void handleCreate(e)}>
    {#if createError}
      <Callout tone="danger" word="Error">{createError}</Callout>
    {/if}

    <div class="u-token-fields">
      <Input
        bind:value={tokenName}
        label="Token label"
        placeholder="automation-bot"
        required
      />
      <Select
        bind:value={expiryDays}
        label="Expiration"
        options={expiryOptions}
      />
    </div>

    <RadioGroup
      label="Permissions"
      options={scopeModeOptions}
      bind:value={scopeMode}
      inline
    />

    {#if scopeMode === 'scoped'}
      <div class="u-token-scopes">
        {#if availablePermissions.length === 0}
          <EmptyState
            title="No permissions available"
            description="Your account does not currently hold any permissions to delegate."
          />
        {:else}
          <PermissionMatrix
            permissions={availablePermissions}
            bind:selected={selectedScopes}
          />
        {/if}
      </div>
    {/if}

    <div class="u-access-form-actions">
      <Button type="button" variant="ghost" onclick={() => (createOpen = false)}>Cancel</Button>
      <Button type="submit" variant="primary" loading={creating}>Create token</Button>
    </div>
  </form>
</Dialog>

<ConfirmDialog
  open={revokeTarget !== null}
  title="Revoke API token"
  description="Revoke {revokeTarget?.name ?? ''}? Any scripts or apps using this token will lose access immediately."
  confirmLabel="Revoke"
  tone="danger"
  loading={revoking}
  onconfirm={() => void handleRevoke()}
  onclose={() => (revokeTarget = null)}
/>

<style>
  .u-token-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }
  .u-token-bar .u-page-desc {
    margin: 0;
  }
  .u-token-expired {
    color: var(--danger);
  }
  .u-token-reveal {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .u-token-reveal p {
    margin: 0;
  }
  .u-token-fields {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 180px;
    gap: var(--space-3);
    align-items: start;
  }
  .u-token-scopes {
    max-height: 320px;
    overflow-y: auto;
    padding-right: var(--space-1);
  }
  @media (max-width: 640px) {
    .u-token-fields {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
