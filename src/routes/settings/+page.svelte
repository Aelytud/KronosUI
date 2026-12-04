<script lang="ts">
  import {
    Button,
    Card,
    KronosLogo,
    PageHeader,
    Switch,
    ThemePicker,
    getKronosTheme,
    pushToast
  } from '$lib';
  import { getBackend, resetDemo, switchCluster } from '../mock-backend.svelte.js';

  const backend = getBackend();
  const activeTheme = $derived(getKronosTheme());
</script>

<div class="u-main-col">
  <PageHeader
    breadcrumbs={[{ label: 'System' }, { label: 'Settings' }]}
    title="Settings"
    description="Appearance, brand mark, and mock backend simulation controls."
  >
    {#snippet actions()}
      <Button variant="secondary" icon="refresh" onclick={resetDemo}>Reset demo data</Button>
    {/snippet}
  </PageHeader>

  <div class="u-main-body">
    <div class="settings-rows">
      <div class="settings-row">
        <div class="settings-col">
          <h2 class="settings-heading">Theme</h2>
          <p class="u-muted" style:margin="4px 0 0" style:font-size="13px">
            Active: <span class="u-mono">{activeTheme}</span>
          </p>
        </div>
        <div class="settings-main">
          <ThemePicker
            onchange={(id) =>
              pushToast({ title: `Theme switched to ${id}`, tone: 'success' })}
          />
        </div>
      </div>

      <div class="settings-row">
        <div class="settings-col">
          <h2 class="settings-heading">Brand mark</h2>
          <p class="u-muted" style:margin="4px 0 0" style:font-size="13px">
            Precision dial + accent index
          </p>
        </div>
        <div class="settings-main logo-strip">
          <div class="logo-cell">
            <KronosLogo size={22} />
            <span class="u-muted u-mono">22px</span>
          </div>
          <div class="logo-cell">
            <KronosLogo size={28} variant="wordmark" label="Kronos" />
            <span class="u-muted u-mono">wordmark</span>
          </div>
          <div class="logo-cell">
            <KronosLogo size={24} variant="wordmark" label="aelytud" />
            <span class="u-muted u-mono">platform</span>
          </div>
        </div>
      </div>

      <div class="settings-row">
        <div class="settings-col">
          <h2 class="settings-heading">Cluster contexts</h2>
          <p class="u-muted" style:margin="4px 0 0" style:font-size="13px">
            Click to switch active cluster
          </p>
        </div>
        <div class="settings-main grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
          {#each backend.allClusters as c}
            <Card
              title={c.name}
              description="{c.hosts.length} workloads · {c.sub}"
              aside={c.id === backend.clusterId ? 'Active' : 'Switch'}
              onclick={() => switchCluster(c.id)}
            />
          {/each}
        </div>
      </div>

      <div class="settings-row">
        <div class="settings-col">
          <h2 class="settings-heading">Mock backend</h2>
          <p class="u-muted" style:margin="4px 0 0" style:font-size="13px">
            Control simulated runtime behavior
          </p>
        </div>
        <div class="settings-main flex flex-col gap-4 max-w-md">
          <Switch
            label="Live telemetry ticks (2 s)"
            description="Streams CPU, GPU, and request samples continuously"
            bind:checked={backend.liveTicks}
          />
          <Switch
            label="Simulate API 504 timeout"
            description="Causes API Explorer requests in Logs & API to fail for retry testing"
            bind:checked={backend.simulateApiFault}
          />
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  .settings-rows {
    display: flex;
    flex-direction: column;
    gap: 40px;
  }

  .settings-row {
    display: grid;
    grid-template-columns: 240px 1fr;
    gap: var(--space-6);
    align-items: start;
  }

  @media (max-width: 820px) {
    .settings-row {
      grid-template-columns: 1fr;
    }
  }

  .settings-heading {
    margin: 0;
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
    color: var(--ink);
  }

  .settings-main {
    min-width: 0;
  }

  .logo-strip {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
  }

  .logo-cell {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--bg-200);
  }
</style>
