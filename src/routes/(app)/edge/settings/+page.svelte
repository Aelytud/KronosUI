<script lang="ts">
  import {
    Button,
    Callout,
    ConfirmDialog,
    PageHeader,
    Section,
    Segmented,
    Select,
    SettingRow,
    Switch,
    pushToast
  } from '$lib';
  import ZoneSelect from '../../../../demo/ZoneSelect.svelte';
  import { act, db, request } from '../../../../demo/store.svelte.js';
  import type { Zone, ZoneSettings } from '../../../../demo/types.js';

  let confirmPurge = $state(false);
  let purging = $state(false);

  const s = $derived(db.zone?.settings);

  // Settings apply at once: optimistic update, rolled back if the API says no.
  async function set<K extends keyof ZoneSettings>(key: K, value: ZoneSettings[K], label: string): Promise<void> {
    const zone = db.zone;
    if (!zone) return;
    const before = zone.settings[key];
    zone.settings[key] = value;
    const ok = await act(request<Zone>('PATCH', `/api/zones/${zone.id}/settings`, { [key]: value }));
    if (ok) pushToast({ title: label, tone: 'success', durationMs: 2500 });
    else zone.settings[key] = before;
  }

  async function purge(): Promise<void> {
    confirmPurge = false;
    purging = true;
    const res = await act(request<{ purged: number }>('POST', `/api/zones/${db.zoneId}/purge`, {}));
    purging = false;
    if (res) pushToast({ title: `Purged ${res.purged.toLocaleString('en-GB')} cached files`, tone: 'success' });
  }

  const on = (b: boolean) => (b ? 'on' : 'off');
</script>

<div class="u-main-col is-narrow">
  <PageHeader title="Zone settings" description="Changes apply to {db.zoneId} at once and reach every edge location within 30 seconds.">
    {#snippet actions()}
      <ZoneSelect />
    {/snippet}
  </PageHeader>

  {#if s}
    <div class="u-main-body zs-body">
      {#if s.underAttack}
        <Callout tone="warning" word="Under attack mode">
          Every visitor gets an interstitial check before reaching {db.zoneId}.
          {#snippet action()}
            <Button size="sm" onclick={() => void set('underAttack', false, 'Under attack mode off')}>Turn off</Button>
          {/snippet}
        </Callout>
      {/if}
      {#if s.developmentMode}
        <Callout tone="info" word="Development mode">Caching is bypassed; it turns itself off after 3 hours.</Callout>
      {/if}

      <Section title="SSL/TLS">
        <div>
          <SettingRow title="Encryption mode" description="How the edge connects to your origin. Strict checks the origin certificate; Flexible sends plain HTTP to it.">
            <Segmented
              value={s.sslMode}
              onchange={(v) => void set('sslMode', v as ZoneSettings['sslMode'], `Encryption mode: ${v}`)}
              items={[
                { value: 'off', label: 'Off' },
                { value: 'flexible', label: 'Flexible' },
                { value: 'full', label: 'Full' },
                { value: 'strict', label: 'Strict' }
              ]}
            />
          </SettingRow>
          <SettingRow title="Always use HTTPS" description="Redirects every HTTP request to HTTPS with a 301.">
            <Switch hideLabel label="Always use HTTPS" checked={s.alwaysHttps} onchange={(v) => void set('alwaysHttps', v, `Always use HTTPS ${on(v)}`)} />
          </SettingRow>
          <SettingRow title="Minimum TLS version" description="Clients that only speak older versions are refused.">
            <Select
              value={s.minTls}
              onchange={(v) => void set('minTls', v as ZoneSettings['minTls'], `Minimum TLS ${v}`)}
              options={[
                { value: '1.0', label: 'TLS 1.0', hint: 'not recommended' },
                { value: '1.2', label: 'TLS 1.2' },
                { value: '1.3', label: 'TLS 1.3' }
              ]}
            />
          </SettingRow>
        </div>
      </Section>

      <Section title="Security">
        <div>
          <SettingRow title="Under attack mode" description="Challenges every visitor. Use only during an active layer 7 attack; it slows down real users.">
            <Switch hideLabel label="Under attack mode" checked={s.underAttack} onchange={(v) => void set('underAttack', v, `Under attack mode ${on(v)}`)} />
          </SettingRow>
          <SettingRow title="Bot fight mode" description="Challenges requests that match known automation patterns.">
            <Switch hideLabel label="Bot fight mode" checked={s.botFight} onchange={(v) => void set('botFight', v, `Bot fight mode ${on(v)}`)} />
          </SettingRow>
        </div>
      </Section>

      <Section title="Caching">
        <div>
          <SettingRow title="Caching level" description="Aggressive also caches URLs that differ only by query string.">
            <Segmented
              value={s.cacheLevel}
              onchange={(v) => void set('cacheLevel', v as ZoneSettings['cacheLevel'], `Caching level: ${v}`)}
              items={[
                { value: 'basic', label: 'Basic' },
                { value: 'standard', label: 'Standard' },
                { value: 'aggressive', label: 'Aggressive' }
              ]}
            />
          </SettingRow>
          <SettingRow title="Browser cache TTL" description="How long browsers keep files before asking again.">
            <Select
              value={String(s.browserTtl)}
              onchange={(v) => void set('browserTtl', Number(v), 'Browser cache TTL changed')}
              options={[
                { value: '1800', label: '30 minutes' },
                { value: '3600', label: '1 hour' },
                { value: '14400', label: '4 hours' },
                { value: '86400', label: '1 day' }
              ]}
            />
          </SettingRow>
          <SettingRow title="Development mode" description="Bypasses the cache so changes on the origin show up at once.">
            <Switch hideLabel label="Development mode" checked={s.developmentMode} onchange={(v) => void set('developmentMode', v, `Development mode ${on(v)}`)} />
          </SettingRow>
          <SettingRow title="Purge cache" description="Removes every cached file for {db.zoneId}. The origin sees a burst of requests while the cache refills.">
            <Button variant="danger" loading={purging} onclick={() => (confirmPurge = true)}>{purging ? 'Purging…' : 'Purge everything'}</Button>
          </SettingRow>
        </div>
      </Section>
    </div>
  {/if}
</div>

<ConfirmDialog
  bind:open={confirmPurge}
  title="Purge everything on {db.zoneId}"
  description="Every cached file is removed from all edge locations. Expect higher origin load for a few minutes."
  confirmLabel="Purge everything"
  tone="danger"
  onconfirm={() => void purge()}
/>

<style>
  .zs-body {
    gap: var(--space-8);
  }
</style>
