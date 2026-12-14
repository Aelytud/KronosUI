<script lang="ts">
  /*
   * Standard login page of every Kronos app. Renders whatever `/api/v1/auth/config` enables:
   * local username/password, one button per OIDC provider, a dev shortcut, and a hint for
   * forward-auth (Authentik outpost) setups. Reads `?return_to=` and `?error=` from the URL.
   * A roomy card sits on a moving ASCII field (`art` picks the motif per app).
   */
  import { onMount } from 'svelte';
  import AsciiBackdrop, { type AsciiBackdropVariant } from './AsciiBackdrop.svelte';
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
    /** The app's mark (e.g. `/logo.svg`); the Kronos logo when omitted. */
    logo?: string;
    /** One short line under the heading. */
    tagline?: string;
    /** Motif of the moving ASCII background. */
    art?: AsciiBackdropVariant;
    /** Optional picture, dithered faintly behind the ASCII field. */
    wallpaper?: string;
    /** Optional "Forgot password?" / help link. */
    helpUrl?: string;
  }

  let { session, appName, logo, tagline, art = 'plasma', wallpaper, helpUrl }: Props = $props();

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

<div class="lg">
  {#if wallpaper}
    <div class="lg-wall"><DitherImage animate src={wallpaper} gamma={1.35} contrast={1.05} /></div>
  {/if}
  <AsciiBackdrop variant={art} />

  <main class="lg-card">
    <span class="lg-logo">
      {#if logo}<img src={logo} alt="" width="56" height="56" />{:else}<KronosLogo size={44} />{/if}
    </span>
    <h1 class="lg-h">Sign in to {appName}</h1>
    {#if tagline}<p class="lg-tag">{tagline}</p>{/if}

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
</div>

<style>
  .lg {
    position: relative;
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 48px 20px;
    background: var(--bg-000);
    overflow: hidden;
    isolation: isolate;
  }
  .lg-wall {
    position: absolute;
    inset: 0;
    opacity: 0.18;
  }
  .lg-wall :global(.u-dither-img) {
    position: absolute;
    inset: 0;
  }
  .lg-card {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    width: min(440px, 100%);
    padding: 44px 44px 40px;
    border-radius: 22px;
    background: color-mix(in srgb, var(--bg-100) 88%, transparent);
    -webkit-backdrop-filter: blur(10px);
    backdrop-filter: blur(10px);
    box-shadow:
      0 0 0 1px var(--line-strong),
      0 24px 60px -20px rgb(0 0 0 / 0.45);
    text-align: center;
    animation: lg-rise 420ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
  }
  .lg-logo {
    display: inline-flex;
    margin-bottom: 22px;
    color: var(--ink);
  }
  .lg-logo img {
    display: block;
    border-radius: 14px;
  }
  .lg-h {
    margin: 0;
    font-size: 28px;
    line-height: 36px;
    font-weight: 600;
    letter-spacing: -0.015em;
    color: var(--ink);
  }
  .lg-tag {
    margin: 8px 0 0;
    font-size: 15px;
    line-height: 22px;
    color: var(--ink-muted);
  }
  .lg-card > .lg-error,
  .lg-card > .lg-form,
  .lg-card > .lg-alts,
  .lg-card > .lg-muted {
    margin-top: 28px;
  }
  .lg-error {
    width: 100%;
    text-align: left;
  }
  .lg-or + .lg-alts,
  .lg-error + .lg-form,
  .lg-error + .lg-alts {
    margin-top: 16px !important;
  }
  .lg-muted {
    margin: 0 0 16px;
    font-size: 14px;
    color: var(--ink-muted);
  }
  .lg-form,
  .lg-alts {
    display: flex;
    flex-direction: column;
    gap: 16px;
    width: 100%;
    text-align: left;
  }
  .lg-alts {
    gap: 10px;
  }
  .lg-card :global(.u-btn) {
    height: 44px;
    font-size: 15px;
  }
  .lg-card :global(.u-input) {
    min-height: 44px;
  }
  .lg-card :global(.u-input input) {
    font-size: 15px;
  }
  .lg-card :global(.u-field-label) {
    font-size: 14px;
  }
  .lg-form :global(.u-btn) {
    margin-top: 6px;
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
    font-size: 14px;
    font-weight: 500;
    color: var(--ink);
  }
  .lg-forgot {
    font-size: 13px;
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
    margin: 22px 0;
    font-size: 12px;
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
  @media (max-width: 520px) {
    .lg-card {
      padding: 32px 24px 28px;
    }
  }
  @keyframes lg-rise {
    from {
      opacity: 0;
      transform: translateY(10px) scale(0.99);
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
    .is-shake,
    .lg-card {
      animation: none;
    }
  }
</style>
