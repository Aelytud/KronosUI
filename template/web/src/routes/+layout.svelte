<script lang="ts">
  import '../app.css';
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { KronosShell, type NavGroupDef } from '@aelytud/kronos-ui';
  import { session } from '$lib/state/session.svelte.js';

  let { children }: { children: Snippet } = $props();

  const currentPath = $derived(page.url.pathname);
  const onLogin = $derived(currentPath.startsWith('/login'));

  // Anonymous users are redirected to /login by the API client (401 handler).
  $effect(() => {
    if (!onLogin) void session.load();
  });

  const navGroups = $derived<NavGroupDef[]>([
    {
      title: '{{app_title}}',
      items: [{ label: 'Home', href: '/', active: currentPath === '/', shortcut: 'g h' }]
    },
    {
      title: 'System',
      items: [
        ...(session.canManageAccess
          ? [{ label: 'Access & Groups', href: '/access', active: currentPath.startsWith('/access'), shortcut: 'g a' }]
          : []),
        { label: 'Settings', href: '/settings', active: currentPath.startsWith('/settings'), shortcut: 'g s' }
      ]
    }
  ]);
</script>

{#if onLogin}
  {@render children()}
{:else}
  <KronosShell
    appId="{{app}}"
    appName="{{app}}"
    {navGroups}
    principal={session.shellPrincipal}
    accountPlacement="sidebar"
    accessHref={session.canManageAccess ? '/access' : undefined}
    settingsHref="/settings"
    onSignOut={session.user?.method !== 'dev' ? () => void session.logout() : undefined}
  >
    {@render children()}
  </KronosShell>
{/if}
