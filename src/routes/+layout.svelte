<script lang="ts">
  import '../app.css';
  import type { Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import {
    Button,
    Dialog,
    KeyValue,
    KronosShell,
    RadioGroup,
    Status,
    ToastViewport,
    getKronosTheme,
    pushToast,
    type AelytudAppEntry,
    type CommandGroup,
    type NavGroupDef
  } from '$lib';
  import {
    getBackend,
    healHost,
    refreshTelemetry,
    stepLiveTelemetry,
    switchCluster,
    type ClusterId
  } from './mock-backend.svelte.js';

  interface Props {
    children: Snippet;
  }

  let { children }: Props = $props();

  const backend = getBackend();
  let clock = $state(new Date().toTimeString().slice(0, 5));
  let clusterModalOpen = $state(false);
  let accountModalOpen = $state(false);

  $effect(() => {
    if (typeof window === 'undefined') return;
    const t = window.setInterval(() => {
      clock = new Date().toTimeString().slice(0, 5);
    }, 15_000);
    return () => window.clearInterval(t);
  });

  $effect(() => {
    if (!backend.liveTicks || typeof window === 'undefined') return;
    const t = window.setInterval(() => {
      stepLiveTelemetry();
    }, 2000);
    return () => window.clearInterval(t);
  });

  const currentPath = $derived(page.url.pathname);
  const isLoginRoute = $derived(currentPath === '/login');
  const activeTheme = $derived(getKronosTheme());

  const apps = $derived<AelytudAppEntry[]>([
    { id: 'overview', name: 'Overview', href: '/', icon: 'chart', description: 'Telemetry' },
    {
      id: 'hosts',
      name: 'Hosts & workloads',
      href: '/hosts',
      icon: 'server',
      description: 'Fleet control',
      alert: backend.degradedCount > 0
    },
    { id: 'topology', name: 'Topology', href: '/topology', icon: 'network', description: 'Network map' },
    { id: 'logs', name: 'Logs & API', href: '/logs', icon: 'terminal', description: 'Streams & REST' },
    { id: 'storage', name: 'Manifests', href: '/storage', icon: 'folder', description: 'GitOps & files' },
    { id: 'deploy', name: 'Deploy', href: '/deploy', icon: 'box', description: 'Provisioning' }
  ]);

  const activeRailId = $derived.by(() => {
    if (currentPath.startsWith('/hosts')) return 'hosts';
    if (currentPath.startsWith('/topology')) return 'topology';
    if (currentPath.startsWith('/logs')) return 'logs';
    if (currentPath.startsWith('/storage')) return 'storage';
    if (currentPath.startsWith('/deploy')) return 'deploy';
    return 'overview';
  });

  const navGroups = $derived<NavGroupDef[]>([
    {
      items: [
        {
          label: 'Command menu',
          shortcut: 'mod+k',
          onClick: () => window.dispatchEvent(new Event('kronos:command'))
        }
      ]
    },
    {
      title: 'Infrastructure',
      items: [
        { label: 'Overview', href: '/', active: currentPath === '/', shortcut: 'g o' },
        {
          label: 'Hosts',
          href: '/hosts',
          active: currentPath === '/hosts',
          count: backend.hosts.length,
          shortcut: 'g h'
        },
        {
          label: 'Topology',
          href: '/topology',
          active: currentPath === '/topology',
          shortcut: 'g t'
        },
        {
          label: 'Deploy',
          href: '/deploy',
          active: currentPath === '/deploy',
          shortcut: 'g d'
        }
      ]
    },
    {
      title: 'Operations',
      items: [
        {
          label: 'Logs & API',
          href: '/logs',
          active: currentPath === '/logs',
          count: backend.logs.length,
          shortcut: 'g l'
        },
        {
          label: 'Manifests',
          href: '/storage',
          active: currentPath === '/storage',
          count: backend.manifests.length,
          shortcut: 'g m'
        }
      ]
    },
    {
      title: 'System',
      items: [
        {
          label: 'Settings',
          href: '/settings',
          active: currentPath === '/settings',
          shortcut: 'g s'
        }
      ]
    }
  ]);

  const commandGroups = $derived<CommandGroup[]>([
    {
      title: 'Go to',
      items: [
        { label: 'Overview', shortcut: 'g o', onRun: () => void goto('/') },
        { label: 'Hosts', shortcut: 'g h', onRun: () => void goto('/hosts') },
        { label: 'Topology', shortcut: 'g t', onRun: () => void goto('/topology') },
        { label: 'Deploy workload', shortcut: 'g d', onRun: () => void goto('/deploy') },
        { label: 'Logs & API', shortcut: 'g l', onRun: () => void goto('/logs') },
        { label: 'Manifests', shortcut: 'g m', onRun: () => void goto('/storage') },
        { label: 'Settings', shortcut: 'g s', onRun: () => void goto('/settings') }
      ]
    },
    {
      title: 'Cluster & operations',
      items: [
        {
          label: `Switch cluster (${backend.clusterId === 'prod-eu' ? 'staging-lab' : 'prod-eu'})`,
          onRun: () =>
            switchCluster(backend.clusterId === 'prod-eu' ? 'staging-lab' : 'prod-eu')
        },
        {
          label: backend.liveTicks ? 'Pause live telemetry' : 'Start live telemetry',
          onRun: () => {
            backend.liveTicks = !backend.liveTicks;
            pushToast({
              title: backend.liveTicks ? 'Live telemetry started' : 'Live telemetry paused',
              tone: 'info'
            });
          }
        },
        {
          label: 'Refresh telemetry',
          onRun: () => refreshTelemetry()
        },
        {
          label: 'Recover degraded hosts',
          onRun: () => {
            for (const h of backend.hosts) {
              if (h.state === 'Degraded' || h.state === 'Failed') healHost(h.id);
            }
          }
        },
        {
          label: 'Sign out',
          onRun: () => void goto('/login')
        }
      ]
    }
  ]);
</script>

{#if isLoginRoute}
  {@render children()}
  <ToastViewport />
{:else}
  <KronosShell
    appId={activeRailId}
    appName="aelytud"
    appSub={backend.cluster.name}
    {apps}
    {navGroups}
    {commandGroups}
    principal={{
      uid: 'uid-elia',
      username: 'elia',
      email: 'elia@aelytud.local',
      groups: ['admins', 'ops'],
      isAdmin: true
    }}
    settingsHref="/settings"
    onSwitcherClick={() => (clusterModalOpen = true)}
    onUserClick={() => (accountModalOpen = true)}
    statusLeft={[
      { text: `1:overview`, active: currentPath === '/', href: '/' },
      { text: `2:hosts (${backend.runningCount}/${backend.hosts.length})`, active: currentPath === '/hosts', href: '/hosts' },
      { text: '3:topology', active: currentPath === '/topology', href: '/topology' },
      { text: '4:logs', active: currentPath === '/logs', href: '/logs' }
    ]}
    statusRight={[
      ...(backend.degradedCount > 0
        ? [{ text: `${backend.degradedCount} degraded`, tone: 'warning' as const, href: '/hosts' }]
        : [{ text: 'all healthy', tone: 'success' as const }]),
      { text: backend.liveTicks ? 'stream live' : 'stream paused' },
      { text: activeTheme },
      { text: clock }
    ]}
  >
    {@render children()}
  </KronosShell>
{/if}

<Dialog
  bind:open={clusterModalOpen}
  title="Switch cluster context"
  description="Inspect and operate either cluster in the simulated backend."
>
  <RadioGroup
    label="Active cluster"
    value={backend.clusterId}
    onchange={(v) => {
      switchCluster(v as ClusterId);
      clusterModalOpen = false;
    }}
    options={[
      {
        value: 'prod-eu',
        label: 'prod-eu · fra-01',
        description: '10 workloads · Authentik, Keto GPU, Halcyon, Homemanager'
      },
      {
        value: 'staging-lab',
        label: 'staging-lab · k3s-dev',
        description: '3 workloads · PR preview & PostgreSQL dev'
      }
    ]}
  />
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (clusterModalOpen = false)}>Close</Button>
  {/snippet}
</Dialog>

<Dialog
  bind:open={accountModalOpen}
  title="Operator session"
  description="Authenticated via Authentik Proxy Outpost."
>
  <KeyValue
    items={[
      { label: 'User', value: 'elia' },
      { label: 'Email', value: 'elia@aelytud.local', mono: true },
      { label: 'Groups', value: 'admins, ops', mono: true },
      { label: 'Theme', value: activeTheme, mono: true }
    ]}
  />
  <Status tone="success">Session active</Status>
  {#snippet footer()}
    <Button variant="ghost" onclick={() => (accountModalOpen = false)}>Close</Button>
    <Button
      variant="secondary"
      onclick={() => {
        accountModalOpen = false;
        void goto('/settings');
      }}
    >
      Settings
    </Button>
    <Button
      variant="primary"
      onclick={() => {
        accountModalOpen = false;
        void goto('/login');
      }}
    >
      Sign out
    </Button>
  {/snippet}
</Dialog>
