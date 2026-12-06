<script lang="ts">
  import {
    Button,
    ConfirmDialog,
    PageHeader,
    Section,
    Select,
    SettingRow,
    Switch,
    ThemePicker
  } from '$lib';
  import { api, db, savePrefs } from '../../../demo/store.svelte.js';

  let confirmReset = $state(false);
</script>

<div class="u-main-col is-narrow">
  <PageHeader title="Settings" description="Your preferences and the demo backend. Preferences are stored in this browser." />

  <div class="u-main-body st-body">
    <Section title="Appearance">
      <ThemePicker />
    </Section>

    <Section title="Defaults">
      <div>
        <SettingRow title="Site" description="The site every page opens with.">
          <Select
            value={db.siteId}
            onchange={(v) => {
              db.siteId = v as typeof db.siteId;
              savePrefs();
            }}
            options={db.sites.map((s) => ({ value: s.id, label: s.name, hint: s.location }))}
          />
        </SettingRow>
        <SettingRow title="Auto refresh" description="How often charts and tables reload. Live values from the event stream update regardless.">
          <Select
            value={String(db.refresh)}
            onchange={(v) => {
              db.refresh = Number(v);
              savePrefs();
            }}
            options={[
              { value: '0', label: 'Off' },
              { value: '10', label: 'Every 10 s' },
              { value: '30', label: 'Every 30 s' },
              { value: '60', label: 'Every minute' },
              { value: '300', label: 'Every 5 minutes' }
            ]}
          />
        </SettingRow>
      </div>
    </Section>

    <Section title="Mock backend">
      <div>
        <SettingRow
          title="Live updates"
          description="The backend ticks every 2 s: CPU, client traffic, logs and alert evaluation. Pause it to look at a still picture."
          note={db.conn === 'live' ? 'Event stream connected' : 'Event stream disconnected'}
        >
          <Switch hideLabel label="Live updates" checked={db.settings.liveTicks} onchange={(v) => void api.settings({ liveTicks: v })} />
        </SettingRow>
        <SettingRow
          title="Fail API requests"
          description="Every request except this setting answers 504 after its usual delay, so error states can be checked on every page."
        >
          <Switch hideLabel label="Fail API requests" checked={db.settings.faultApi} onchange={(v) => void api.settings({ faultApi: v })} />
        </SettingRow>
        <SettingRow title="Reset demo data" description="Restores hosts, devices, DNS records and alerts to their starting state for everyone using this server.">
          <Button variant="danger" onclick={() => (confirmReset = true)}>Reset</Button>
        </SettingRow>
      </div>
    </Section>
  </div>
</div>

<ConfirmDialog
  bind:open={confirmReset}
  title="Reset demo data"
  description="All changes made in this session are lost."
  confirmLabel="Reset data"
  tone="danger"
  onconfirm={() => {
    confirmReset = false;
    void api.reset();
  }}
/>

<style>
  .st-body {
    gap: var(--space-8);
  }
</style>
