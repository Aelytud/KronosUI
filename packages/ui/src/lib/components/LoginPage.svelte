<script lang="ts">
  /*
   * Standard login page of every Kronos app. Renders whatever `/api/v1/auth/config` enables:
   * local username/password, one button per OIDC provider, a dev shortcut, and a hint for
   * forward-auth (Authentik outpost) setups. Reads `?return_to=` and `?error=` from the URL.
   */
  import { onMount } from 'svelte';
  import Button from './Button.svelte';
  import Callout from './Callout.svelte';
  import DitherImage from './DitherImage.svelte';
  import Input from './Input.svelte';
  import KronosLogo from './KronosLogo.svelte';
  import { ApiError, errorMessage } from '../platform/api.js';
  import type { LoginMethod, Session } from '../platform/session.svelte.js';

  interface Props {
    session: Session;
    /** Product name shown in the heading. */
    appName: string;
    /** Optional picture for the right-hand panel. */
    wallpaper?: string;
    /** Optional "Forgot password?" / help link. */
    helpUrl?: string;
  }

  let { session, appName, wallpaper, helpUrl }: Props = $props();

  const ERRORS: Record<string, string> = {
    invalid_credentials: 'Wrong username or password.',
    oidc_unavailable: 'The identity provider is unreachable. Try again shortly.',
    oidc_expired: 'The sign-in took too long. Please try again.',
    oidc_denied: 'The identity provider denied the sign-in.',
    oidc_invalid: 'The sign-in response could not be verified.',
    session: 'Could not create a session. Please try again.'
  };

  let methods = $state<LoginMethod[]>([]);
  let loading = $state(true);
  let returnTo = $state('/');
  let username = $state('');
  let password = $state('');
  let busy = $state(false);
  let error = $state('');
  let shake = $state(0);

  const local = $derived(methods.some((m) => m.kind === 'local'));
  const oidc = $derived(methods.filter((m): m is Extract<LoginMethod, { kind: 'oidc' }> => m.kind === 'oidc'));
  const dev = $derived(methods.some((m) => m.kind === 'dev'));
  const forwardOnly = $derived(methods.length > 0 && methods.every((m) => m.kind === 'forward_auth'));

  function safeReturn(raw: string | null): string {
    return raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/\\') ? raw : '/';
  }

  onMount(async () => {
    const params = new URLSearchParams(window.location.search);
    returnTo = safeReturn(params.get('return_to'));
    const code = params.get('error');
    if (code) error = ERRORS[code] ?? 'Sign-in failed.';
    try {
      methods = await session.loadMethods();
    } catch (err) {
      error = errorMessage(err);
    } finally {
      loading = false;
    }
  });

  function fail(msg: string): void {
    error = msg;
    busy = false;
    shake++;
  }

  async function submit(): Promise<void> {
    error = '';
    if (!username.trim() || !password) return fail('Enter username and password.');
    busy = true;
    try {
      await session.login(username.trim(), password);
      window.location.assign(returnTo);
    } catch (err) {
      password = '';
      fail(err instanceof ApiError ? (ERRORS[err.code] ?? err.message) : errorMessage(err));
    }
  }
</script>

<div class="lg" class:lg--solo={!wallpaper}>
  <section class="lg-side">
    <main class="lg-main">
      <span class="lg-logo"><KronosLogo size={28} /></span>
      <h1 class="lg-h">Sign in to {appName}</h1>

      {#if error}
        <div class="lg-error"><Callout tone="danger" word="Error">{error}</Callout></div>
      {/if}

      {#if loading}
        <p class="lg-muted">Loading…</p>
      {:else if forwardOnly}
        <p class="lg-muted">Sign-in is handled by your single sign-on portal.</p>
        <Button variant="primary" block icon="shield-check" onclick={() => window.location.assign(returnTo)}>Continue</Button>
      {:else}
        {#if local}
          {#key shake}
            <form
              class="lg-form"
              class:is-shake={shake > 0}
              novalidate
              onsubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <Input label="Username" autocomplete="username" bind:value={username} oninput={() => (error = '')} />
              <div class="lg-field">
                <div class="lg-label">
                  <label for="lg-pw">Password</label>
                  {#if helpUrl}<a href={helpUrl} class="lg-forgot">Forgot password?</a>{/if}
                </div>
                <Input id="lg-pw" type="password" autocomplete="current-password" bind:value={password} oninput={() => (error = '')} />
              </div>
              <Button type="submit" variant="primary" block loading={busy}>Sign in</Button>
            </form>
          {/key}
        {/if}

        {#if local && (oidc.length > 0 || dev)}
          <div class="lg-or" aria-hidden="true">or</div>
        {/if}

        <div class="lg-alts">
          {#each oidc as method (method.loginUrl)}
            <Button variant={local ? 'secondary' : 'primary'} block icon="shield-check" disabled={busy} onclick={() => session.loginWithOidc(method, returnTo)}>
              Sign in with {method.displayName}
            </Button>
          {/each}
          {#if dev}
            <Button variant="secondary" block icon="terminal" onclick={() => window.location.assign(returnTo)}>Continue as dev user</Button>
          {/if}
        </div>
      {/if}
    </main>
  </section>

  {#if wallpaper}
    <section class="lg-art">
      <DitherImage animate src={wallpaper} gamma={1.35} contrast={1.05} />
    </section>
  {/if}
</div>

<style>
  .lg {
    min-height: 100vh;
    display: grid;
    grid-template-columns: minmax(360px, 34%) 1fr;
    background: var(--bg-000);
  }
  .lg--solo {
    grid-template-columns: 1fr;
  }
  .lg-side {
    display: flex;
    flex-direction: column;
    padding: 28px 32px 22px;
    background: var(--bg-100);
  }
  .lg-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 100%;
    max-width: 320px;
    margin: 0 auto;
    text-align: center;
  }
  .lg-logo {
    display: inline-flex;
    margin-bottom: 28px;
    color: var(--ink);
  }
  .lg-h {
    margin: 0 0 24px;
    font-size: 24px;
    line-height: 30px;
    font-weight: 600;
    color: var(--ink);
  }
  .lg-error {
    width: 100%;
    margin-bottom: 16px;
    text-align: left;
  }
  .lg-muted {
    margin: 0 0 16px;
    font-size: 13px;
    color: var(--ink-muted);
  }
  .lg-form,
  .lg-alts {
    display: flex;
    flex-direction: column;
    gap: 14px;
    width: 100%;
    text-align: left;
  }
  .lg-alts {
    gap: 10px;
  }
  .lg-main :global(.u-btn) {
    height: 38px;
  }
  .lg-form :global(.u-btn) {
    margin-top: 4px;
  }
  .lg-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .lg-label {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    font-size: 13px;
    font-weight: 500;
    color: var(--ink);
  }
  .lg-forgot {
    font-size: 12px;
    color: var(--ink-muted);
    text-decoration: none;
  }
  .lg-forgot:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  .lg-or {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    margin: 20px 0;
    font-size: 11px;
    color: var(--ink-subtle);
  }
  .lg-or::before,
  .lg-or::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--line);
  }
  .is-shake {
    animation: lg-shake 340ms cubic-bezier(0.36, 0.07, 0.19, 0.97);
  }
  .lg-art {
    position: relative;
    min-width: 0;
    overflow: hidden;
  }
  .lg-art :global(.u-dither-img) {
    position: absolute;
    inset: 0;
    opacity: 0.55;
  }
  @media (max-width: 860px) {
    .lg {
      grid-template-columns: 1fr;
    }
    .lg-art {
      display: none;
    }
  }
  @keyframes lg-shake {
    20%,
    60% {
      transform: translateX(-5px);
    }
    40%,
    80% {
      transform: translateX(5px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .is-shake {
      animation: none;
    }
  }
</style>
