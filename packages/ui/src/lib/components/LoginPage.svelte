<script lang="ts">
  /*
   * Standard login page of every Kronos app. Renders whatever `/api/v1/auth/config` enables:
   * one button per OIDC provider (the usual way in), a local username/password form, a dev
   * shortcut, and a note for forward-auth (Authentik outpost) setups. Reads `?return_to=` and
   * `?error=` from the URL.
   *
   * Layout: one centred column on the page's own black, no card. Behind it, three quiet layers:
   * a scanned hex dump that barely changes, a fine braille grain drifting over it (both masked
   * away around the form), and the app's name as a huge outline along the bottom edge.
   */
  import { onMount } from 'svelte';
  import { slide } from 'svelte/transition';
  import type { AsciiBackdropVariant } from './AsciiBackdrop.svelte';
  import AsciiLayer from './AsciiLayer.svelte';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';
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
    /** What the app is for, in a few words: the line under the heading. */
    tagline?: string;
    /** @deprecated No longer used: every app shares the same background. */
    art?: AsciiBackdropVariant;
    /** @deprecated No longer used. */
    wallpaper?: string;
    /** Optional "Forgot password?" / help link. */
    helpUrl?: string;
  }

  let { session, appName, logo, tagline, helpUrl }: Props = $props();

  /*
   * The outlined name at the bottom: the first word only ("Keto", not "Keto Workspace"). It has
   * one size and one line width in every app, sized for an 11 letter name (Homemanager), and
   * only gets smaller for longer names.
   * Bold letters with tight tracking are about 0.56em wide, which keeps it inside ~90% of the width.
   */
  const mark = $derived(appName.split(/\s+/)[0] ?? appName);
  const markVw = $derived(Math.min(14.5, 160 / mark.length));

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

<div class="lg">
  <div class="lg-hex"><AsciiLayer variant="hexdump" cell={12} strength={0.2} speed={0.12} /></div>
  <div class="lg-grain"><AsciiLayer variant="grain" strength={0.22} speed={2} /></div>
  <div class="lg-name" aria-hidden="true" style:font-size="max(0px, min({markVw}vw, 26vh, (50vh - 240px) * 0.8))">{mark}</div>

  <main class="lg-center">
    <section class="lg-col" aria-labelledby="lg-title">
      <header class="lg-head">
        {#if logo}<img src={logo} alt="" width="40" height="40" />{:else}<KronosLogo size={40} label="" />{/if}
        <h1 id="lg-title">Sign in to {appName}</h1>
        {#if tagline}<p>{tagline}</p>{/if}
      </header>

      {#if error}
        <p class="lg-error" role="alert" transition:slide={{ duration: 160 }}><Icon name="alert-circle" size={14} />{error}</p>
      {/if}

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
                iconRight={i === 0 ? 'arrow-right' : undefined}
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
            <p class="lg-or"><span>or</span></p>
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
              <Input label="User name" autocomplete="username" spellcheck={false} bind:value={username} oninput={() => (error = '')} />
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
    </section>
    <p class="lg-help">Trouble signing in? Ask whoever runs this server.</p>
  </main>
</div>

<style>
  .lg {
    position: relative;
    min-height: 100vh;
    background: var(--bg-000);
    color: var(--ink);
    overflow: hidden;
    isolation: isolate;
  }
  /* Underneath, barely changing: strongest at the edges, gone around the form. */
  .lg-hex {
    position: absolute;
    inset: 0;
    -webkit-mask-image: radial-gradient(ellipse 60% 60% at 50% 45%, transparent 22%, #000 78%);
    mask-image: radial-gradient(ellipse 60% 60% at 50% 45%, transparent 22%, #000 78%);
    animation: lg-fade 900ms var(--ease-out) both;
  }
  /* The grain drifts over it, calm around the content, denser at the edges. */
  .lg-grain {
    position: absolute;
    inset: 0;
    -webkit-mask-image: radial-gradient(ellipse 75% 70% at 50% 50%, transparent 30%, #000 85%);
    mask-image: radial-gradient(ellipse 75% 70% at 50% 50%, transparent 30%, #000 85%);
    animation: lg-fade 900ms var(--ease-out) both;
  }
  /* Its height ends below the last line of the form, whatever the height of the window. */
  .lg-name {
    position: absolute;
    left: 50%;
    translate: -50% 0;
    bottom: max(8px, 1.5vh);
    max-width: 94vw;
    /* Tall enough for descenders: the "g" in Homemanager must not run off the bottom edge. */
    line-height: 1.22;
    font-weight: 700;
    letter-spacing: -0.06em;
    color: transparent;
    -webkit-text-stroke: clamp(1.75px, 0.014em, 3px) var(--line-strong);
    white-space: nowrap;
    pointer-events: none;
    user-select: none;
  }

  .lg-center {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 24px;
    min-height: 100vh;
    padding: 48px 16px 96px;
  }
  .lg-col {
    display: flex;
    flex-direction: column;
    gap: 20px;
    width: min(360px, 100%);
    animation: lg-in 320ms var(--ease-out) both;
  }
  .lg-head {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-bottom: 8px;
    text-align: center;
  }
  .lg-head img {
    display: block;
  }
  .lg-head h1 {
    margin: 20px 0 6px;
    font-size: 22px;
    line-height: 28px;
    font-weight: 600;
    letter-spacing: -0.015em;
  }
  .lg-head p {
    margin: 0;
    max-width: 32ch;
    font-size: 14px;
    line-height: 21px;
    color: var(--ink-muted);
  }
  .lg-error {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin: 0;
    font-size: 13px;
    line-height: 18px;
    color: var(--danger);
  }
  .lg-error :global(svg) {
    flex: none;
    margin-top: 2px;
  }
  .lg-note {
    margin: 0;
    font-size: 14px;
    line-height: 20px;
    color: var(--ink-muted);
    text-align: center;
  }
  .lg-sso,
  .lg-form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .lg-sso {
    gap: 8px;
  }
  .lg-col :global(.u-btn),
  .lg-col :global(.u-input) {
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
    font-size: 13px;
    line-height: 18px;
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
    gap: 14px;
    margin: 0;
    font-size: 13px;
    color: var(--ink-subtle);
  }
  .lg-or::before,
  .lg-or::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--line);
  }
  .lg-dev {
    align-self: center;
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
  .lg-help {
    margin: 0;
    font-size: 13px;
    color: var(--ink-subtle);
    text-align: center;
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
    .lg-col,
    .lg-hex,
    .lg-grain {
      animation: none;
    }
  }
</style>
