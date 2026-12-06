<script lang="ts">
  import '../app.css';
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import {
    Button,
    KronosShell,
    Status,
    ToastViewport,
    UserRow,
    type NavGroupDef
  } from '@aelytud/kronos-ui';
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
  >
    {#snippet sidebarFooter()}
      {#if session.user}
        <div class="user-box">
          <UserRow name={session.name} email={session.user.email ?? undefined} />
          <div class="user-meta">
            {#if session.isAdmin}
              <Status tone="info" quiet>Admin</Status>
            {/if}
            {#if session.user.method !== 'dev'}
              <Button size="sm" variant="ghost" onclick={() => void session.logout()}>Sign out</Button>
            {/if}
          </div>
        </div>
      {/if}
    {/snippet}

    {@render children()}
  </KronosShell>
  <ToastViewport />
{/if}

<style>
  .user-box {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .user-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 10px;
  }
</style>
