<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    AsciiField,
    Button,
    Input,
    KronosLogo,
    Status,
    pushToast
  } from '$lib';
  import { getBackend } from '../mock-backend.svelte.js';

  const backend = getBackend();
  let username = $state('elia');
  let password = $state('••••••••••••');
  let signingIn = $state(false);

  function signIn(): void {
    signingIn = true;
    window.setTimeout(() => {
      signingIn = false;
      pushToast({ title: `Signed in as ${username || 'elia'}`, tone: 'success' });
      void goto('/');
    }, 380);
  }
</script>

<div class="login-root">
  <AsciiField pattern="contours" lens animate fade="edges" />

  <div class="login-grid">
    <form
      class="login-pane"
      onsubmit={(e) => {
        e.preventDefault();
        signIn();
      }}
    >
      <KronosLogo size={24} variant="wordmark" label="aelytud" />

      <div class="login-head">
        <h1 class="login-title">Sign in</h1>
        <p class="u-muted" style:margin="6px 0 0">
          Authenticate with Authentik to access cluster consoles.
        </p>
      </div>

      <div class="flex flex-col gap-4">
        <Input label="Username" bind:value={username} mono />
        <Input label="Password" type="password" bind:value={password} />
      </div>

      <div class="flex flex-col gap-2">
        <Button
          variant="primary"
          type="submit"
          block
          shortcut="mod+enter"
          loading={signingIn}
        >
          {signingIn ? 'Signing in…' : 'Sign in'}
        </Button>
        <Button variant="secondary" block onclick={signIn}>
          Continue with passkey
        </Button>
      </div>
    </form>

    <aside class="login-services" aria-label="Services">
      <div class="login-svc-head">Services in {backend.cluster.name}</div>
      <ul class="login-svc-list">
        <li>
          <span>Autoland</span>
          <Status tone="success">Up</Status>
        </li>
        <li>
          <span>Keto Workspaces</span>
          <Status tone="success">Up</Status>
        </li>
        <li>
          <span>Halcyon Panel</span>
          <Status tone={backend.degradedCount > 0 ? 'warning' : 'success'}>
            {backend.degradedCount > 0 ? 'Degraded' : 'Up'}
          </Status>
        </li>
        <li>
          <span>Homemanager</span>
          <Status tone="success">Up</Status>
        </li>
      </ul>
    </aside>
  </div>
</div>

<style>
  .login-root {
    position: relative;
    isolation: isolate;
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: var(--space-6);
    background: var(--bg-000);
  }

  .login-grid {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 780px;
    display: grid;
    grid-template-columns: 1fr 280px;
    gap: 1px;
    background: var(--line);
    border-radius: var(--radius-lg);
    overflow: hidden;
    box-shadow: var(--shadow-pop);
  }

  @media (max-width: 720px) {
    .login-grid {
      grid-template-columns: 1fr;
    }
  }

  .login-pane {
    background: var(--bg-100);
    padding: var(--space-8);
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }

  .login-title {
    margin: 0;
    font-size: 32px;
    line-height: 38px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: var(--ink);
  }

  .login-services {
    background: var(--bg-100);
    padding: var(--space-8) var(--space-6);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  .login-svc-head {
    font-size: 13px;
    font-weight: 500;
    color: var(--ink-muted);
  }

  .login-svc-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }

  .login-svc-list li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 36px;
    border-bottom: 1px solid var(--line);
    font-size: 14px;
    color: var(--ink);
  }

  .login-svc-list li:last-child {
    border-bottom: 0;
  }
</style>
