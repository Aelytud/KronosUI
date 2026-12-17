<script lang="ts">
  import { goto } from '$app/navigation';
  import { fly, slide } from 'svelte/transition';
  import {
    Avatar,
    Button,
    Callout,
    Checkbox,
    ConfirmDialog,
    CopyValue,
    Dialog,
    Icon,
    Input,
    PageHeader,
    Panel,
    Section,
    Segmented,
    Select,
    SettingRow,
    Status,
    Switch,
    Table,
    Timeline,
    Tooltip,
    pushToast,
    pushUndo,
    reducedMotion,
    type TableColumn,
    type TimelineItem
  } from '$lib';
  import { account, GROUPS, SCOPES, type AccountSession, type ApiToken, type Passkey, type PasskeyKind } from '../../../demo/account.svelte.js';
  import { db } from '../../../demo/store.svelte.js';
  import { ago, clock } from '../../../demo/format.js';
  import { param, setParam } from '../../../demo/url.js';

  const DAY = 86_400_000;
  const dur = (ms: number) => (reducedMotion() ? 0 : ms);
  const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const when = (t: number | null) => (t === null ? 'Never' : ago(t, db.now()));

  type Tab = 'profile' | 'security' | 'sessions' | 'tokens';
  const tab = $derived((['profile', 'security', 'sessions', 'tokens'].includes(param('tab') ?? '') ? param('tab') : 'profile') as Tab);

  /* ---------------------------------------------------------------- Profile */

  // Edits go to a draft; a bar slides up while it differs from what is saved.
  let draft = $state({ ...account.profile });
  let saving = $state(false);
  const dirty = $derived(
    (Object.keys(draft) as (keyof typeof draft)[]).some((k) => draft[k] !== account.profile[k])
  );
  const nameError = $derived(draft.displayName.trim() ? '' : 'A display name is required.');

  function discard(): void {
    draft = { ...account.profile };
  }
  function saveProfile(): void {
    if (!dirty || nameError) return;
    saving = true;
    setTimeout(() => {
      account.profile = { ...draft, displayName: draft.displayName.trim() };
      draft = { ...account.profile };
      saving = false;
      pushToast({ title: 'Profile saved', tone: 'success' });
    }, 450);
  }

  /* --------------------------------------------------------------- Security */

  const checks = $derived([
    { done: account.passkeys.length > 0, title: 'Sign in with a passkey', detail: 'Phishing-resistant sign-in with a key or this device.' },
    { done: account.passkeys.length > 1, title: 'Register a backup passkey', detail: 'A second key gets you in when the first one is lost.' },
    { done: account.recoveryGenerated !== null, title: 'Store recovery codes', detail: 'One-time codes for when no passkey is at hand.', action: 'recovery' as const },
    { done: account.signInAlerts, title: 'Get sign-in alerts', detail: 'Hear about every new device that signs in.', action: 'alerts' as const }
  ]);
  const score = $derived(checks.filter((c) => c.done).length);

  // Add a passkey: name it, then a simulated WebAuthn ceremony.
  let pkOpen = $state(false);
  let pkName = $state('');
  let pkKind = $state<PasskeyKind>('security-key');
  let pkStep = $state<'name' | 'touch' | 'done'>('name');
  let freshPk = $state<string | null>(null);

  function openAddPasskey(): void {
    pkName = '';
    pkKind = 'security-key';
    pkStep = 'name';
    pkOpen = true;
  }
  function startCeremony(): void {
    if (!pkName.trim()) pkName = pkKind === 'security-key' ? 'Security key' : 'This device';
    pkStep = 'touch';
    setTimeout(() => {
      if (!pkOpen) return;
      pkStep = 'done';
      const id = `pk-${Date.now()}`;
      account.passkeys = [...account.passkeys, { id, name: pkName.trim(), kind: pkKind, added: Date.now(), lastUsed: null }];
      freshPk = id;
      setTimeout(() => {
        pkOpen = false;
        pushToast({ title: `${pkName.trim()} registered`, tone: 'success' });
      }, 900);
    }, 1800);
  }

  let renaming = $state<string | null>(null);
  let renameValue = $state('');
  function startRename(pk: Passkey): void {
    renaming = pk.id;
    renameValue = pk.name;
  }
  function commitRename(): void {
    const v = renameValue.trim();
    if (renaming && v) account.passkeys = account.passkeys.map((p) => (p.id === renaming ? { ...p, name: v } : p));
    renaming = null;
  }
  function removePasskey(pk: Passkey): void {
    const prev = account.passkeys;
    account.passkeys = account.passkeys.filter((p) => p.id !== pk.id);
    pushUndo(`Removed ${pk.name}`, () => (account.passkeys = prev));
  }

  // Recovery codes: shown once, must be acknowledged.
  let codesOpen = $state(false);
  let codes = $state<string[]>([]);
  let codesStored = $state(false);
  function generateCodes(): void {
    const chunk = () => Math.random().toString(36).slice(2, 7).padEnd(5, '0');
    codes = Array.from({ length: 10 }, () => `${chunk()}-${chunk()}`);
    codesStored = false;
    codesOpen = true;
  }
  function finishCodes(): void {
    account.recoveryGenerated = Date.now();
    codesOpen = false;
    pushToast({ title: 'Recovery codes saved', description: 'Older codes no longer work.', tone: 'success' });
  }
  let codesCopied = $state(false);
  function copyCodes(): void {
    void navigator.clipboard?.writeText(codes.join('\n'));
    codesCopied = true;
    setTimeout(() => (codesCopied = false), 1600);
  }
  function downloadCodes(): void {
    const blob = new Blob([`Recovery codes for ${account.profile.email}\n\n${codes.join('\n')}\n`], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kronos-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  /* --------------------------------------------------------------- Sessions */

  const others = $derived(account.sessions.filter((s) => !s.current));
  let confirmAll = $state(false);
  function revokeSession(s: AccountSession): void {
    const prev = account.sessions;
    account.sessions = account.sessions.filter((x) => x.id !== s.id);
    pushUndo(`Signed out ${s.client} on ${s.os}`, () => (account.sessions = prev));
  }
  function revokeOthers(): void {
    const prev = account.sessions;
    const n = others.length;
    account.sessions = account.sessions.filter((s) => s.current);
    confirmAll = false;
    pushUndo(`Signed out ${n} other ${n === 1 ? 'session' : 'sessions'}`, () => (account.sessions = prev));
  }

  const METHOD: Record<string, string> = { passkey: 'a passkey', password: 'a password', token: 'an API token', sso: 'Authentik SSO' };
  const signInItems = $derived<TimelineItem[]>(
    account.signIns.map((e) => ({
      time: e.time > db.now() - DAY ? clock(e.time) : new Date(e.time).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      title: e.ok ? `Signed in with ${METHOD[e.method]}` : 'Sign-in blocked',
      detail: e.note ?? `${e.client} · ${e.location}`,
      meta: e.ip,
      tone: e.ok ? 'success' : 'warning'
    }))
  );

  /* ----------------------------------------------------------------- Tokens */

  let tokOpen = $state(false);
  let tokName = $state('');
  let tokScope = $state('observe:read');
  let tokExpiry = $state('90');
  let tokTouched = $state(false);
  let revealed = $state<{ name: string; secret: string } | null>(null);
  let revokeTarget = $state<ApiToken | null>(null);
  const tokError = $derived(
    !tokName.trim()
      ? 'Give the token a name, e.g. the system that uses it.'
      : account.tokens.some((t) => t.name.toLowerCase() === tokName.trim().toLowerCase())
        ? 'A token with this name exists.'
        : ''
  );

  function openCreateToken(): void {
    tokName = '';
    tokScope = 'observe:read';
    tokExpiry = '90';
    tokTouched = false;
    tokOpen = true;
  }
  function createToken(): void {
    tokTouched = true;
    if (tokError) return;
    const hex = Math.random().toString(16).slice(2, 6);
    const secret = `krn_live_${hex}_${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`;
    const name = tokName.trim();
    account.tokens = [
      { id: `t-${Date.now()}`, name, prefix: `krn_live_${hex}`, scope: tokScope, created: Date.now(), lastUsed: null, expires: tokExpiry === 'never' ? null : Date.now() + Number(tokExpiry) * DAY },
      ...account.tokens
    ];
    revealed = { name, secret };
    tokOpen = false;
  }
  function confirmRevoke(): void {
    const t = revokeTarget;
    if (!t) return;
    const prev = account.tokens;
    account.tokens = account.tokens.filter((x) => x.id !== t.id);
    revokeTarget = null;
    pushUndo(`Revoked ${t.name}`, () => (account.tokens = prev));
  }

  const tokenCols: TableColumn<ApiToken>[] = [
    { key: 'name', label: 'Name', render: tokenName },
    { key: 'scope', label: 'Scope', render: tokenScope },
    { key: 'lastUsed', label: 'Last used', num: true, sortable: true, sortValue: (t) => t.lastUsed ?? 0, text: (t) => when(t.lastUsed) },
    { key: 'expires', label: 'Expires', width: 150, render: tokenExpiry, sortable: true, sortValue: (t) => t.expires ?? Infinity }
  ];

  const timezones = ['Europe/Zurich', 'Europe/Berlin', 'Europe/London', 'UTC', 'America/New_York'].map((z) => ({ value: z, label: z }));
</script>

{#snippet tokenName(t: ApiToken)}
  <span class="ac-tok">
    <span class="u-name">{t.name}</span>
    <span class="ac-tok-prefix">{t.prefix}…</span>
  </span>
{/snippet}

{#snippet tokenScope(t: ApiToken)}
  <span class="ac-scope" class:is-wide={t.scope === 'admin:*'}>
    {#if t.scope === 'admin:*'}<Icon name="alert-triangle" size={12} />{/if}{t.scope}
  </span>
{/snippet}

{#snippet tokenExpiry(t: ApiToken)}
  {#if t.expires === null}
    <span class="u-muted">Never</span>
  {:else if t.expires - db.now() < 30 * DAY}
    <Status tone="warning">In {Math.max(1, Math.round((t.expires - db.now()) / DAY))} d</Status>
  {:else}
    {day(t.expires)}
  {/if}
{/snippet}

<div class="u-main-col is-narrow">
  <PageHeader
    title="Account"
    tabs={[
      { value: 'profile', label: 'Profile' },
      { value: 'security', label: 'Security' },
      { value: 'sessions', label: 'Sessions', count: account.sessions.length },
      { value: 'tokens', label: 'API tokens', count: account.tokens.length }
    ]}
    activeTab={tab}
    ontabchange={(v) => setParam('tab', v === 'profile' ? null : v)}
  >
    {#snippet actions()}
      <Button variant="secondary" icon="log-out" onclick={() => void goto('/login?signedout=1')}>Sign out</Button>
    {/snippet}
  </PageHeader>

  <div class="u-main-body ac-body">
    {#key tab}
      <div class="ac-tab" in:fly={{ y: 6, duration: dur(220) }}>
        {#if tab === 'profile'}
          <!-- Identity -------------------------------------------------- -->
          <section class="ac-hero">
            <Avatar name={account.profile.displayName} email={account.profile.email} size={64} />
            <div class="ac-hero-text">
              <h2 class="ac-hero-name">{account.profile.displayName}</h2>
              <div class="ac-hero-line">
                <span class="ac-mono">{account.profile.username}</span>
                <span aria-hidden="true">·</span>
                <span>{account.profile.email}</span>
              </div>
              <div class="ac-hero-groups">
                <span>{GROUPS.map((g) => g.name).join(', ')}</span>
                <span aria-hidden="true">·</span>
                <span>Member since {day(account.memberSince)}</span>
              </div>
            </div>
            <Button variant="secondary" size="sm" iconRight="external-link" href="https://auth.unyct.com/if/user/">
              Open in Authentik
            </Button>
          </section>

          <Section title="Profile">
            <div class="u-settings">
              <SettingRow title="Display name" description="Shown in the top bar, in activity and on deploys you start.">
                <Input bind:value={draft.displayName} error={dirty ? nameError : ''} class="ac-field" aria-label="Display name" />
              </SettingRow>
              <SettingRow title="Email" description="Comes from Authentik and is used for alerts and sign-in.">
                <span class="ac-locked"><Icon name="lock" size={14} />{account.profile.email}</span>
              </SettingRow>
              <SettingRow title="Username" description="Used for SSH, the CLI and audit logs. Managed by Authentik.">
                <span class="ac-locked ac-mono"><Icon name="lock" size={14} />{account.profile.username}</span>
              </SettingRow>
            </div>
          </Section>

          <Section title="Regional">
            <div class="u-settings">
              <SettingRow title="Time zone" description="Times in tables, charts and logs are shown in this zone.">
                <Select options={timezones} bind:value={draft.timezone} class="ac-field" />
              </SettingRow>
              <SettingRow title="Clock" description="Example: {draft.clock === '24h' ? '23:40' : '11:40 PM'}">
                <Segmented
                  value={draft.clock}
                  onchange={(v) => (draft.clock = v as '24h' | '12h')}
                  items={[
                    { value: '24h', label: '24 h' },
                    { value: '12h', label: '12 h' }
                  ]}
                />
              </SettingRow>
              <SettingRow title="Default site" description="The site every session opens with.">
                <Select
                  options={(db.sites.length ? db.sites : [{ id: 'fra-01', name: 'fra-01' }]).map((s) => ({ value: s.id, label: s.name }))}
                  bind:value={draft.defaultSite}
                  class="ac-field"
                />
              </SettingRow>
            </div>
          </Section>

          <Section title="Groups">
            <ul class="ac-groups">
              {#each GROUPS as g}
                <li>
                  <span class="ac-group-icon"><Icon name="users" size={16} /></span>
                  <span class="ac-group-text">
                    <span class="u-name">{g.name}</span>
                    <span class="ac-sub">{g.grants}</span>
                  </span>
                  <span class="ac-sub">via Authentik</span>
                </li>
              {/each}
            </ul>
          </Section>
        {:else if tab === 'security'}
          <!-- Checkup ---------------------------------------------------- -->
          <section class="ac-check">
            <div class="ac-check-ring" style:--p={score / checks.length} aria-label="{score} of {checks.length} done">
              <svg viewBox="0 0 44 44" aria-hidden="true">
                <circle cx="22" cy="22" r="19" class="ac-ring-track" />
                <circle cx="22" cy="22" r="19" class="ac-ring-fill" pathLength="1" />
              </svg>
              <span>{score}/{checks.length}</span>
            </div>
            <div class="ac-check-text">
              <h2>{score === checks.length ? 'Your account is well protected' : 'Finish securing your account'}</h2>
              <p>{score === checks.length ? 'Every recommendation is in place.' : `${checks.length - score} ${checks.length - score === 1 ? 'step is' : 'steps are'} left.`}</p>
            </div>
            <ul class="ac-check-list">
              {#each checks as c (c.title)}
                <li class:is-done={c.done}>
                  <Icon name={c.done ? 'check-circle' : 'alert-circle'} size={16} class="ac-check-icon" />
                  <span class="ac-check-item">
                    <span class="u-name">{c.title}</span>
                    <span class="ac-sub">{c.detail}</span>
                  </span>
                  {#if !c.done}
                    {#if c.action === 'recovery'}
                      <Button size="sm" onclick={generateCodes}>Generate</Button>
                    {:else if c.action === 'alerts'}
                      <Button size="sm" onclick={() => (account.signInAlerts = true)}>Turn on</Button>
                    {:else}
                      <Button size="sm" onclick={openAddPasskey}>Add passkey</Button>
                    {/if}
                  {/if}
                </li>
              {/each}
            </ul>
          </section>

          <Panel title="Passkeys" flush>
            {#snippet aside()}
              <Button size="sm" icon="plus" onclick={openAddPasskey}>Add passkey</Button>
            {/snippet}
            <ul class="ac-list">
              {#each account.passkeys as pk (pk.id)}
                <li class:is-fresh={freshPk === pk.id} transition:slide={{ duration: dur(200) }}>
                  <span class="ac-list-icon"><Icon name={pk.kind === 'security-key' ? 'key' : 'monitor'} size={16} /></span>
                  <span class="ac-list-text">
                    {#if renaming === pk.id}
                      <!-- svelte-ignore a11y_autofocus -->
                      <input
                        class="ac-rename"
                        bind:value={renameValue}
                        autofocus
                        aria-label="Passkey name"
                        onblur={commitRename}
                        onkeydown={(e) => {
                          if (e.key === 'Enter') commitRename();
                          if (e.key === 'Escape') renaming = null;
                        }}
                      />
                    {:else}
                      <span class="u-name">{pk.name}</span>
                    {/if}
                    <span class="ac-sub">
                      {pk.kind === 'security-key' ? 'Security key' : 'Platform authenticator'} · added {day(pk.added)} · {pk.lastUsed ? `used ${ago(pk.lastUsed, db.now())}` : 'not used yet'}
                    </span>
                  </span>
                  <span class="ac-list-actions">
                    <Button size="sm" variant="ghost" icon="pencil" label="Rename {pk.name}" onclick={() => startRename(pk)} />
                    {#if account.passkeys.length > 1}
                      <Button size="sm" variant="ghost" icon="trash" label="Remove {pk.name}" onclick={() => removePasskey(pk)} />
                    {:else}
                      <Tooltip label="Add another passkey before removing the last one">
                        <Button size="sm" variant="ghost" icon="trash" label="Remove {pk.name}" tooltip={false} disabled />
                      </Tooltip>
                    {/if}
                  </span>
                </li>
              {/each}
            </ul>
          </Panel>

          <Section title="Sign-in policy">
            <div class="u-settings">
              <SettingRow title="Require a passkey" description="Passwords alone are refused; Authentik asks for a passkey on every sign-in.">
                <Switch hideLabel label="Require a passkey" bind:checked={account.requirePasskey} />
              </SettingRow>
              <SettingRow title="Sign-in alerts" description="An email to {account.profile.email} when a new device or CLI signs in.">
                <Switch hideLabel label="Sign-in alerts" bind:checked={account.signInAlerts} />
              </SettingRow>
              <SettingRow title="Confirm sensitive actions" description="Ask for the passkey again before deleting hosts, DNS records or tokens.">
                <Select
                  bind:value={account.reauth}
                  class="ac-field-sm"
                  options={[
                    { value: '5m', label: 'After 5 min' },
                    { value: '15m', label: 'After 15 min' },
                    { value: '1h', label: 'After 1 hour' },
                    { value: 'never', label: 'Never' }
                  ]}
                />
              </SettingRow>
              <SettingRow
                title="Recovery codes"
                description="Ten one-time codes for when no passkey is at hand. Generating new ones voids the old."
                note={account.recoveryGenerated ? `Generated ${ago(account.recoveryGenerated, db.now())}` : 'Not generated yet'}
              >
                <Button size="sm" onclick={generateCodes}>{account.recoveryGenerated ? 'Regenerate' : 'Generate'}</Button>
              </SettingRow>
            </div>
          </Section>
        {:else if tab === 'sessions'}
          <Panel title="Where you're signed in" flush>
            {#snippet aside()}
              {#if others.length}
                <Button size="sm" variant="ghost" onclick={() => (confirmAll = true)}>Sign out all others</Button>
              {/if}
            {/snippet}
            <ul class="ac-list">
              {#each account.sessions as s (s.id)}
                <li transition:slide={{ duration: dur(200) }}>
                  <span class="ac-list-icon"><Icon name={s.kind === 'cli' ? 'terminal' : 'monitor'} size={16} /></span>
                  <span class="ac-list-text">
                    <span class="ac-list-title">
                      <span class="u-name">{s.client} on {s.os}</span>
                      {#if s.current}<span class="ac-here">This device</span>{/if}
                    </span>
                    <span class="ac-sub">
                      {s.location} · <span class="ac-mono">{s.ip}</span> · {s.current ? 'active now' : `active ${ago(s.lastActive, db.now())}`}
                    </span>
                  </span>
                  <span class="ac-list-actions">
                    {#if !s.current}
                      <Button size="sm" variant="ghost" onclick={() => revokeSession(s)}>Sign out</Button>
                    {/if}
                  </span>
                </li>
              {/each}
            </ul>
          </Panel>

          <Panel title="Recent sign-ins" aside="Last 7 days">
            <Timeline items={signInItems} />
          </Panel>
        {:else}
          {#if revealed}
            <div transition:slide={{ duration: dur(220) }}>
              <Callout tone="success" word="Copy it now" ondismiss={() => (revealed = null)}>
                <span class="ac-secret">
                  <span><b>{revealed.name}</b> is ready. This is the only time the token is shown.</span>
                  <CopyValue value={revealed.secret} mono />
                </span>
              </Callout>
            </div>
          {/if}

          <Panel title="Personal API tokens" flush>
            {#snippet aside()}
              <Button size="sm" variant="primary" icon="plus" shortcut="c" onclick={openCreateToken}>Create token</Button>
            {/snippet}
            {#if account.tokens.length === 0}
              <div class="ac-empty">
                <p>No tokens. Create one for CI, Terraform or scripts that talk to the API.</p>
                <Button size="sm" icon="plus" onclick={openCreateToken}>Create token</Button>
              </div>
            {:else}
              <Table columns={tokenCols} rows={account.tokens} rowKey={(t) => t.id}>
                {#snippet rowActions(t)}
                  <Button size="sm" variant="ghost" onclick={() => (revokeTarget = t)}>Revoke</Button>
                {/snippet}
              </Table>
            {/if}
          </Panel>
          <p class="ac-foot">Tokens act with your permissions, narrowed to their scope. Send them as <span class="ac-mono">Authorization: Bearer …</span></p>
        {/if}
      </div>
    {/key}
  </div>

  {#if dirty && tab === 'profile'}
    <div class="ac-savebar" transition:fly={{ y: 24, duration: dur(220) }} role="region" aria-label="Unsaved changes">
      <span><Icon name="info" size={14} /> Unsaved changes</span>
      <span class="ac-savebar-actions">
        <Button variant="ghost" size="sm" onclick={discard}>Discard</Button>
        <Button variant="primary" size="sm" shortcut="mod+s" loading={saving} disabled={Boolean(nameError)} onclick={saveProfile}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </span>
    </div>
  {/if}
</div>

<!-- Add passkey ------------------------------------------------------- -->
<Dialog bind:open={pkOpen} title="Add a passkey" description={pkStep === 'name' ? 'Name it after the key or device, so you can tell them apart later.' : undefined}>
  {#if pkStep === 'name'}
    <div class="ac-pk-kinds" role="radiogroup" aria-label="Kind">
      {#each [{ v: 'security-key', icon: 'key', t: 'Security key', d: 'YubiKey or another FIDO2 key' }, { v: 'platform', icon: 'monitor', t: 'This device', d: 'Touch ID, Windows Hello' }] as k}
        <button type="button" role="radio" aria-checked={pkKind === k.v} class:is-on={pkKind === k.v} onclick={() => (pkKind = k.v as PasskeyKind)}>
          <Icon name={k.icon as 'key' | 'monitor'} size={18} />
          <span class="u-name">{k.t}</span>
          <span class="ac-sub">{k.d}</span>
        </button>
      {/each}
    </div>
    <Input label="Name" placeholder={pkKind === 'security-key' ? 'YubiKey 5 Nano' : 'ThinkPad fingerprint'} bind:value={pkName} onkeydown={(e: KeyboardEvent) => e.key === 'Enter' && startCeremony()} />
  {:else}
    <div class={['ac-ceremony', pkStep === 'done' && 'is-done'].filter(Boolean).join(' ')} aria-live="polite">
      <span class="ac-ceremony-mark">
        <Icon name={pkStep === 'done' ? 'check' : pkKind === 'security-key' ? 'key' : 'monitor'} size={22} />
      </span>
      <b>{pkStep === 'done' ? 'Passkey added' : pkKind === 'security-key' ? 'Touch your security key' : 'Confirm with your fingerprint or PIN'}</b>
      <span class="ac-sub">{pkStep === 'done' ? `${pkName} can sign you in from now on.` : 'Your browser is waiting for the authenticator…'}</span>
    </div>
  {/if}
  {#snippet footer()}
    {#if pkStep === 'name'}
      <Button variant="ghost" onclick={() => (pkOpen = false)}>Cancel</Button>
      <Button variant="primary" onclick={startCeremony}>Continue</Button>
    {:else if pkStep === 'touch'}
      <Button variant="ghost" onclick={() => (pkOpen = false)}>Cancel</Button>
    {/if}
  {/snippet}
</Dialog>

<!-- Recovery codes ----------------------------------------------------- -->
<Dialog bind:open={codesOpen} title="Recovery codes" description="Each code works once. Keep them somewhere safe and offline; they are not shown again.">
  <ol class="ac-codes">
    {#each codes as c, i}
      <li style:--i={i}><span class="ac-code-n">{i + 1}</span>{c}</li>
    {/each}
  </ol>
  <div class="ac-codes-tools">
    <Button size="sm" variant="ghost" icon={codesCopied ? 'check' : 'copy'} onclick={copyCodes}>{codesCopied ? 'Copied' : 'Copy all'}</Button>
    <Button size="sm" variant="ghost" icon="download" onclick={downloadCodes}>Download .txt</Button>
  </div>
  <Checkbox label="I have stored these codes" bind:checked={codesStored} />
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (codesOpen = false)}>Cancel</Button>
    <Button variant="primary" disabled={!codesStored} onclick={finishCodes}>Done</Button>
  {/snippet}
</Dialog>

<!-- Create token ------------------------------------------------------- -->
<Dialog bind:open={tokOpen} title="Create API token" description="The token acts with your permissions, narrowed to one scope.">
  <Input
    label="Name"
    placeholder="GitLab CI deploy"
    bind:value={tokName}
    error={tokTouched ? tokError : ''}
    oninput={() => (tokTouched = false)}
    onkeydown={(e: KeyboardEvent) => e.key === 'Enter' && createToken()}
  />
  <Select label="Scope" bind:value={tokScope} options={SCOPES} mono />
  {#if tokScope === 'admin:*'}
    <p class="ac-warn" transition:slide={{ duration: dur(160) }}><Icon name="alert-triangle" size={14} /> This token can do everything you can, including deleting hosts.</p>
  {/if}
  <div class="u-field">
    <span class="u-field-label">Expires</span>
    <Segmented
      value={tokExpiry}
      onchange={(v) => (tokExpiry = v)}
      items={[
        { value: '30', label: '30 days' },
        { value: '90', label: '90 days' },
        { value: '365', label: '1 year' },
        { value: 'never', label: 'Never' }
      ]}
    />
  </div>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (tokOpen = false)}>Cancel</Button>
    <Button variant="primary" shortcut="mod+enter" onclick={createToken}>Create token</Button>
  {/snippet}
</Dialog>

<ConfirmDialog
  bind:open={confirmAll}
  title="Sign out all other sessions?"
  description="{others.length} {others.length === 1 ? 'session' : 'sessions'} on other devices and the CLI end at once. This device stays signed in."
  confirmLabel="Sign out others"
  tone="danger"
  onconfirm={revokeOthers}
/>

<ConfirmDialog
  bind:open={
    () => revokeTarget !== null,
    (v) => {
      if (!v) revokeTarget = null;
    }
  }
  title="Revoke {revokeTarget?.name ?? 'token'}?"
  description="Anything still using it gets 401 Unauthorized from the next request on."
  confirmLabel="Revoke token"
  tone="danger"
  onconfirm={confirmRevoke}
/>

<style>
  .ac-body {
    gap: var(--space-6);
    padding-bottom: calc(var(--space-12) * 2);
  }
  .ac-tab {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
  }
  .ac-mono {
    font-family: var(--font-mono);
    font-size: 13px;
  }
  .ac-sub {
    font-size: 13px;
    line-height: 18px;
    color: var(--ink-muted);
  }

  /* Identity */
  .ac-hero {
    display: flex;
    align-items: center;
    gap: var(--space-5);
    padding: var(--space-5);
    border-radius: var(--radius-md);
    background: var(--bg-100);
    box-shadow: 0 0 0 1px var(--line-strong);
  }
  .ac-hero-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .ac-hero-name {
    margin: 0;
    font-size: 20px;
    line-height: 28px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .ac-hero-line {
    display: flex;
    gap: var(--space-2);
    font-size: 14px;
    color: var(--ink-muted);
  }
  .ac-hero-groups {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: 13px;
    color: var(--ink-muted);
  }
  .ac-here {
    font-size: 12px;
    color: var(--ink-muted);
  }
  .ac-scope {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-mono);
    font-size: 13px;
    color: var(--ink);
  }
  .ac-scope.is-wide :global(.u-icon) {
    color: var(--warning);
  }
  :global(.ac-field) {
    width: 260px;
  }
  :global(.ac-field-sm) {
    width: 170px;
  }
  .ac-locked {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--ink);
  }
  .ac-locked :global(.u-icon) {
    color: var(--ink-subtle);
  }

  .ac-groups {
    list-style: none;
    margin: 0;
    padding: 0;
    border-radius: var(--radius-md);
    background: var(--bg-100);
    box-shadow: 0 0 0 1px var(--line-strong);
  }
  .ac-groups li {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-4) var(--space-4);
  }
  .ac-groups li + li {
    border-top: 1px solid var(--line);
  }
  .ac-group-icon,
  .ac-list-icon {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    flex: none;
    border-radius: var(--radius-md);
    background: var(--bg-200);
    color: var(--ink-muted);
  }
  .ac-group-text,
  .ac-list-text,
  .ac-check-item {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  /* Security checkup */
  .ac-check {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--space-1) var(--space-5);
    align-items: center;
    padding: var(--space-5);
    border-radius: var(--radius-md);
    background: var(--bg-100);
    box-shadow: 0 0 0 1px var(--line-strong);
  }
  .ac-check-ring {
    position: relative;
    width: 64px;
    height: 64px;
    display: grid;
    place-items: center;
    font-size: 15px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .ac-check-ring svg {
    position: absolute;
    inset: 0;
    transform: rotate(-90deg);
  }
  .ac-ring-track,
  .ac-ring-fill {
    fill: none;
    stroke-width: 4;
  }
  .ac-ring-track {
    stroke: var(--bg-300, var(--line-strong));
  }
  .ac-ring-fill {
    stroke: var(--success);
    stroke-linecap: round;
    stroke-dasharray: 1;
    stroke-dashoffset: calc(1 - var(--p));
    transition: stroke-dashoffset 600ms var(--ease-out);
  }
  .ac-check-text h2 {
    margin: 0;
    font-size: 16px;
    line-height: 22px;
    font-weight: 600;
  }
  .ac-check-text p {
    margin: 2px 0 0;
    font-size: 14px;
    color: var(--ink-muted);
  }
  .ac-check-list {
    grid-column: 1 / -1;
    list-style: none;
    margin: var(--space-3) 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  .ac-check-list li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) 0;
    border-top: 1px solid var(--line);
  }
  .ac-check-list :global(.ac-check-icon) {
    color: var(--warning);
    flex: none;
  }
  .ac-check-list li.is-done :global(.ac-check-icon) {
    color: var(--success);
  }
  .ac-check-list li.is-done .u-name {
    color: var(--ink-muted);
  }

  /* Lists (passkeys, sessions) */
  .ac-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .ac-list li {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-3) var(--space-4);
    transition: background-color var(--dur-1) var(--ease-out);
  }
  .ac-list li + li {
    border-top: 1px solid var(--line);
  }
  .ac-list li:hover {
    background: color-mix(in srgb, var(--ink) 4%, transparent);
  }
  .ac-list li.is-fresh {
    animation: ac-fresh 1.6s var(--ease-out);
  }
  @keyframes ac-fresh {
    from {
      background: color-mix(in srgb, var(--success) 16%, transparent);
    }
  }
  .ac-list-title {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .ac-list-actions {
    display: flex;
    gap: 2px;
    flex: none;
    opacity: 0.6;
    transition: opacity var(--dur-1) var(--ease-out);
  }
  .ac-list li:hover .ac-list-actions,
  .ac-list-actions:focus-within {
    opacity: 1;
  }
  .ac-rename {
    font: inherit;
    font-weight: 500;
    color: var(--ink);
    height: 26px;
    padding: 0 var(--space-2);
    margin-left: calc(-1 * var(--space-2));
    border: 0;
    border-radius: var(--radius-sm);
    background: var(--bg-000);
    box-shadow: 0 0 0 1px var(--control-border-active), 0 0 0 3px color-mix(in srgb, var(--inverse) 18%, transparent);
    outline: 0;
    max-width: 320px;
  }

  /* Tokens */
  .ac-tok {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .ac-tok-prefix {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--ink-muted);
  }
  .ac-secret {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .ac-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-8) var(--space-4);
    color: var(--ink-muted);
  }
  .ac-empty p {
    margin: 0;
  }
  .ac-foot {
    margin: calc(-1 * var(--space-4)) 0 0;
    font-size: 13px;
    color: var(--ink-muted);
  }
  .ac-warn {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    font-size: 13px;
    color: var(--warning);
  }

  /* Save bar */
  .ac-savebar {
    position: sticky;
    bottom: 20px;
    z-index: 20;
    align-self: center;
    width: min(560px, calc(100% - 48px));
    margin-top: calc(-1 * calc(var(--space-8) * 2));
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
    border-radius: 999px;
    background: var(--bg-200);
    box-shadow: 0 0 0 1px var(--line-strong), var(--shadow-pop, 0 12px 32px rgb(0 0 0 / 0.35));
    font-size: 14px;
  }
  .ac-savebar > span:first-child {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--ink);
  }
  .ac-savebar-actions {
    display: flex;
    gap: var(--space-2);
  }

  /* Passkey dialog */
  .ac-pk-kinds {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .ac-pk-kinds button {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-1);
    padding: var(--space-3);
    border: 0;
    border-radius: var(--radius-md);
    background: var(--bg-100);
    box-shadow: inset 0 0 0 1px var(--line-strong);
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: box-shadow var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out);
  }
  .ac-pk-kinds button:hover {
    background: var(--bg-200);
  }
  .ac-pk-kinds button.is-on {
    box-shadow: inset 0 0 0 1.5px var(--inverse), 0 0 0 3px color-mix(in srgb, var(--inverse) 20%, transparent);
  }
  .ac-pk-kinds button :global(.u-icon) {
    margin-bottom: var(--space-1);
    color: var(--ink-muted);
  }
  .ac-ceremony {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-5) 0 var(--space-2);
    text-align: center;
  }
  .ac-ceremony-mark {
    position: relative;
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    margin-bottom: var(--space-3);
    border-radius: 50%;
    background: color-mix(in srgb, var(--inverse) 14%, var(--bg-100));
    color: var(--inverse);
  }
  .ac-ceremony-mark::before,
  .ac-ceremony-mark::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    border: 1.5px solid var(--inverse);
    animation: ac-pulse 1.6s var(--ease-out) infinite;
  }
  .ac-ceremony-mark::after {
    animation-delay: 0.8s;
  }
  @keyframes ac-pulse {
    from {
      transform: scale(1);
      opacity: 0.6;
    }
    to {
      transform: scale(1.7);
      opacity: 0;
    }
  }
  .ac-ceremony.is-done .ac-ceremony-mark {
    background: color-mix(in srgb, var(--success) 16%, var(--bg-100));
    color: var(--success);
    animation: ac-pop 360ms var(--ease-spring, var(--ease-out));
  }
  .ac-ceremony.is-done .ac-ceremony-mark::before,
  .ac-ceremony.is-done .ac-ceremony-mark::after {
    display: none;
  }
  @keyframes ac-pop {
    from {
      transform: scale(0.8);
    }
  }

  /* Recovery codes */
  .ac-codes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2) var(--space-6);
    margin: 0;
    padding: var(--space-4) var(--space-4);
    list-style: none;
    border-radius: var(--radius-md);
    background: var(--bg-000);
    box-shadow: inset 0 0 0 1px var(--line);
    font-family: var(--font-mono);
    font-size: 14px;
    letter-spacing: 0.02em;
  }
  .ac-codes li {
    display: flex;
    gap: var(--space-3);
    animation: ac-code-in 260ms var(--ease-out) both;
    animation-delay: calc(var(--i) * 25ms);
  }
  @keyframes ac-code-in {
    from {
      opacity: 0;
      transform: translateY(3px);
    }
  }
  .ac-code-n {
    width: 2ch;
    text-align: right;
    color: var(--ink-subtle);
  }
  .ac-codes-tools {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  @media (prefers-reduced-motion: reduce) {
    .ac-codes li,
    .ac-list li.is-fresh,
    .ac-ceremony-mark::before,
    .ac-ceremony-mark::after {
      animation: none;
    }
  }
</style>
