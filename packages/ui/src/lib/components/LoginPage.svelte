<script lang="ts">
  /*
   * Standard login page of every Kronos app. Renders whatever `/api/v1/auth/config` enables:
   * one button per OIDC provider (the usual way in), a local username/password form, a dev
   * shortcut, and a note for forward-auth (Authentik outpost) setups. Reads `?return_to=` and
   * `?error=` from the URL.
   *
   * Layout: the form sits in a plain column on the left, left-aligned under the app's logo and
   * name, the way people scan a form. The right side is a recessed picture panel: the moving
   * ASCII field is its background and the app's tagline is the only text on it. Below 900px the
   * panel goes away and the form is the whole page.
   */
  import { onMount } from 'svelte';
  import AsciiBackdrop, { type AsciiBackdropVariant } from './AsciiBackdrop.svelte';
  import Button from './Button.svelte';
  import DitherImage from './DitherImage.svelte';
  import Input from './Input.svelte';
  import KronosLogo from './KronosLogo.svelte';
  import { ApiError, errorMessage } from '../platform/api.js';
  import type { LoginMethod, Session } from '../platform/session.svelte.js';

  interface Props {
    session: Session;
    /** Product name, shown next to the logo. */
    appName: string;
    /** The app's mark (e.g. `/logo.svg`); the Kronos logo when omitted. */
    logo?: string;
    /** What the app is for, in a few words: set large on the picture panel. */
    tagline?: string;
    /** Motif of the moving ASCII background on the picture panel. */
    art?: AsciiBackdropVariant;
    /** Optional picture, dithered faintly under the ASCII field. */
    wallpaper?: string;
    /** Optional "Forgot password?" / help link. */
    helpUrl?: string;
  }

  let { session, appName, logo, tagline, art = 'plasma', wallpaper, helpUrl }: Props = $props();

  const ERRORS: Record<string, string> = {
    invalid_credentials: 'Wrong username or password.',
    oidc_unavailable: 'The sign-in service is not reachable right now. Try again in a minute.',
    oidc_expired: 'The sign-in took too long. Please start again.',
    oidc_denied: 'The sign-in service turned the request down.',
    oidc_invalid: 'The answer from the sign-in service could not be checked. Please start again.',
    session: 'Could not start a session. Please try again.'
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
    if (code) error = ERRORS[code] ?? 'Sign-in failed. Please try again.';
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
    if (!username.trim() || !password) return fail('Enter your username and password.');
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

<div class="lg" class:has-art={!!tagline || !!art}>
  <section class="lg-side">
    <header class="lg-brand">
      {#if logo}<img src={logo} alt="" width="28" height="28" />{:else}<KronosLogo size={28} />{/if}
      <span>{appName}</span>
    </header>

    <main class="lg-main">
      <h1 class="lg-h">Sign in</h1>

      <p class="lg-error" role="alert" aria-live="assertive">{error}</p>

      {#if loading}
        <div class="lg-wait" aria-busy="true">
          <span class="lg-wait-bar"></span>
          <span class="lg-wait-bar"></span>
        </div>
      {:else if forwardOnly}
        <p class="lg-note">Your single sign-on portal handles sign-in for {appName}.</p>
        <Button variant="primary" block onclick={() => window.location.assign(returnTo)}>Continue</Button>
      {:else}
        {#if oidc.length > 0}
          <div class="lg-sso">
            {#each oidc as method, i (method.loginUrl)}
              <Button
                variant={i === 0 ? 'primary' : 'secondary'}
                block
                disabled={busy}
                onclick={() => session.loginWithOidc(method, returnTo)}
              >
                Continue with {method.displayName}
              </Button>
            {/each}
          </div>
        {/if}

        {#if local}
          {#if oidc.length > 0}
            <p class="lg-or"><span>or with a local account</span></p>
          {/if}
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
                  {#if helpUrl}<a href={helpUrl}>Forgot password?</a>{/if}
                </div>
                <Input id="lg-pw" type="password" autocomplete="current-password" bind:value={password} oninput={() => (error = '')} />
              </div>
              <Button type="submit" variant={oidc.length > 0 ? 'secondary' : 'primary'} block loading={busy}>Sign in</Button>
            </form>
          {/key}
        {/if}

        {#if dev}
          <button type="button" class="lg-dev" onclick={() => window.location.assign(returnTo)}>
            Continue as the development user
          </button>
        {/if}
      {/if}
    </main>
  </section>

  <aside class="lg-art" aria-hidden="true">
    {#if wallpaper}
      <div class="lg-wall"><DitherImage animate src={wallpaper} gamma={1.35} contrast={1.05} /></div>
    {/if}
    <AsciiBackdrop variant={art} calmCenter={false} speed={0.6} />
    {#if tagline}<p class="lg-tagline">{tagline}</p>{/if}
  </aside>
</div>

<style>
  .lg {
    --lg-inset: 12px;
    display: grid;
    grid-template-columns: minmax(380px, 1fr) minmax(0, 1.25fr);
    min-height: 100vh;
    background: var(--bg-000);
    color: var(--ink);
  }

  /* ----- form column ----- */
  .lg-side {
    display: flex;
    flex-direction: column;
    padding: 28px 56px;
    animation: lg-in 320ms var(--ease-out) both;
  }
  .lg-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }
  .lg-brand img {
    display: block;
  }
  .lg-main {
    width: 100%;
    max-width: 360px;
    margin: auto 0;
    padding: 56px 0;
  }
  .lg-h {
    margin: 0;
    font-size: 26px;
    line-height: 32px;
    font-weight: 600;
    letter-spacing: -0.015em;
  }
  .lg-error {
    min-height: 20px;
    margin: 12px 0 12px;
    font-size: 14px;
    line-height: 20px;
    color: var(--danger);
  }
  .lg-error:empty {
    margin-bottom: 4px;
  }
  .lg-note {
    margin: 0 0 16px;
    font-size: 14px;
    line-height: 20px;
    color: var(--ink-muted);
  }
  .lg-sso,
  .lg-form {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .lg-sso {
    gap: 8px;
  }
  .lg-side :global(.u-btn) {
    height: 40px;
  }
  .lg-side :global(.u-input) {
    height: 40px;
  }
  .lg-form > :global(.u-btn) {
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
    font-size: 14px;
    font-weight: 500;
  }
  .lg-label a {
    font-size: 13px;
    font-weight: 400;
    color: var(--ink-muted);
  }
  .lg-or {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 24px 0 20px;
    font-size: 13px;
    color: var(--ink-subtle);
  }
  .lg-or::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--line);
  }
  .lg-dev {
    display: block;
    margin: 20px 0 0;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 13px;
    color: var(--ink-muted);
    text-decoration: underline;
    text-decoration-color: var(--line-strong);
    text-underline-offset: 3px;
    cursor: pointer;
  }
  .lg-dev:hover {
    color: var(--ink);
  }

  /* Loading: the shape of the buttons that are about to appear, so nothing jumps. */
  .lg-wait {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .lg-wait-bar {
    height: 40px;
    border-radius: var(--radius-md);
    background: var(--bg-100);
  }

  /* ----- picture panel ----- */
  .lg-art {
    position: relative;
    margin: var(--lg-inset) var(--lg-inset) var(--lg-inset) 0;
    border-radius: var(--radius-lg);
    overflow: hidden;
    isolation: isolate;
    background: var(--bg-100);
    box-shadow: inset 0 0 0 1px var(--line);
    animation: lg-fade 600ms var(--ease-out) both;
  }
  .lg-art :global(.u-ascii-bg) {
    -webkit-mask-image: linear-gradient(to top, transparent 0%, transparent 18%, #000 60%);
    mask-image: linear-gradient(to top, transparent 0%, transparent 18%, #000 60%);
  }
  .lg-wall {
    position: absolute;
    inset: 0;
    opacity: 0.2;
  }
  .lg-wall :global(.u-dither-img) {
    position: absolute;
    inset: 0;
  }
  .lg-tagline {
    position: absolute;
    left: 48px;
    right: 48px;
    bottom: 44px;
    max-width: 18ch;
    margin: 0;
    font-size: 34px;
    line-height: 40px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: var(--ink);
    text-wrap: balance;
  }

  @media (max-width: 900px) {
    .lg {
      grid-template-columns: minmax(0, 1fr);
    }
    .lg-art {
      display: none;
    }
    .lg-side {
      padding: 24px;
    }
    .lg-main {
      margin: auto;
    }
  }

  .is-shake {
    animation: lg-shake 340ms cubic-bezier(0.36, 0.07, 0.19, 0.97);
  }
  @keyframes lg-in {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
  @keyframes lg-fade {
    from {
      opacity: 0;
    }
  }
  @keyframes lg-shake {
    20%,
    60% {
      transform: translateX(-4px);
    }
    40%,
    80% {
      transform: translateX(4px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .is-shake,
    .lg-side,
    .lg-art {
      animation: none;
    }
  }
</style>
