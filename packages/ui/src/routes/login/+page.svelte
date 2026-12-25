<script lang="ts">
  import { goto } from '$app/navigation';
  import { slide } from 'svelte/transition';
  import { Button, DitherImage, Input, KronosLogo, ToastViewport, reducedMotion } from '$lib';
  import { account } from '../../demo/account.svelte.js';

  /*
   * Minimal sign-in: email and password, then passkey or SSO as equal alternatives.
   * Demo rule: the password "wrong" (or under 6 characters) fails.
   */

  type Busy = '' | 'passkey' | 'sso' | 'email';
  const dur = (ms: number) => (reducedMotion() ? 0 : ms);

  let email = $state(account.profile.email);
  let password = $state('');
  let busy = $state<Busy>('');
  let error = $state('');
  let done = $state(false);
  let shake = $state(0);
  let attempts = $state(0);
  let emailError = $state('');

  function fail(msg: string): void {
    error = msg;
    busy = '';
    shake++;
  }

  function finish(): void {
    busy = '';
    done = true;
    setTimeout(() => void goto('/'), dur(450) || 30);
  }

  function external(kind: 'passkey' | 'sso'): void {
    error = '';
    busy = kind;
    setTimeout(() => busy === kind && finish(), dur(kind === 'sso' ? 1000 : 1500) || 10);
  }

  function submit(): void {
    error = '';
    emailError = '';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      emailError = 'Enter a valid email.';
      shake++;
      return;
    }
    if (attempts >= 3) return fail('Locked for 15 minutes. Use a passkey.');
    if (!password) return fail('Enter your password.');
    busy = 'email';
    setTimeout(() => {
      if (password === 'wrong' || password.length < 6) {
        attempts++;
        password = '';
        return fail(attempts >= 3 ? 'Locked for 15 minutes. Use a passkey.' : 'Wrong password.');
      }
      finish();
    }, dur(600) || 10);
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && busy && busy !== 'email' && (busy = '')} />

<div class="lg">
  <section class="lg-side">
    <main class="lg-main">
      <a class="lg-logo" href="/" aria-label="Kronos home"><KronosLogo size={28} /></a>

      <h1 class="lg-h">{done ? 'Signed in' : 'Welcome back'}</h1>

      {#key shake}
        <form
          class="lg-form"
          class:is-shake={shake > 0}
          novalidate
          onsubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Input label="Email" type="email" placeholder="you@example.com" autocomplete="username webauthn" bind:value={email} error={emailError} oninput={() => (emailError = '')} />
          <div class="lg-field">
            <div class="lg-label">
              <label for="lg-pw">Password</label>
              <a href="https://auth.example.com/if/flow/recovery/" class="lg-forgot">Forgot password?</a>
            </div>
            <Input id="lg-pw" type="password" placeholder="Your password" autocomplete="current-password" bind:value={password} {error} oninput={() => (error = '')} />
          </div>
          <Button type="submit" variant="primary" block loading={busy === 'email'} disabled={(!!busy && busy !== 'email') || done} icon={done ? 'check' : undefined}>
            {done ? 'Opening console' : 'Sign in'}
          </Button>
        </form>
      {/key}

      <div class="lg-or" aria-hidden="true">or</div>

      <div class="lg-alts">
        <Button variant="secondary" block icon="key" loading={busy === 'passkey'} disabled={(!!busy && busy !== 'passkey') || done} onclick={() => external('passkey')}>
          {busy === 'passkey' ? 'Touch your key' : 'Sign in with passkey'}
        </Button>
        <Button variant="secondary" block icon="shield-check" loading={busy === 'sso'} disabled={(!!busy && busy !== 'sso') || done} onclick={() => external('sso')}>
          {busy === 'sso' ? 'Redirecting' : 'Sign in with Authentik SSO'}
        </Button>
      </div>
    </main>

    <nav class="lg-foot" aria-label="Help">
      <a href="https://auth.example.com/if/flow/recovery/">Help</a>
      <span aria-hidden="true">/</span>
      <a href="/account?tab=security">Privacy</a>
    </nav>
  </section>

  <section class="lg-art">
    <DitherImage animate src="/login/wallpaper.jpg" gamma={1.35} contrast={1.05} />
  </section>
</div>

<ToastViewport />

<style>
  .lg {
    min-height: 100vh;
    display: grid;
    grid-template-columns: minmax(360px, 34%) 1fr;
    background: var(--bg-000);
  }

  .lg-side {
    display: flex;
    flex-direction: column;
    padding: var(--space-6) var(--space-8) var(--space-6);
    background: var(--bg-100);
    animation: lg-fade 400ms var(--ease-out) both;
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
  .lg-main > * {
    animation: lg-rise 480ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .lg-main > :nth-child(2) { animation-delay: 40ms; }
  .lg-main > :nth-child(3) { animation-delay: 70ms; }
  .lg-main > :nth-child(4) { animation-delay: 110ms; }
  .lg-main > :nth-child(5) { animation-delay: 140ms; }
  .lg-main > :nth-child(6) { animation-delay: 170ms; }

  .lg-logo {
    display: inline-flex;
    margin-bottom: var(--space-6);
    color: var(--ink);
  }
  .lg-h {
    margin: 0 0 var(--space-6);
    font-size: 24px;
    line-height: 30px;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: var(--ink);
  }

  .lg-form,
  .lg-alts {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    width: 100%;
    text-align: left;
  }
  .lg-alts {
    gap: var(--space-3);
  }
  /* Every way in has the same height and width. */
  .lg-main :global(.u-btn) {
    height: 38px;
  }
  .lg-form :global(.u-btn) {
    margin-top: var(--space-1);
  }
  .lg-field {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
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
    font-weight: 400;
    color: var(--ink-muted);
    text-decoration: none;
    transition: color 150ms var(--ease-out);
  }
  .lg-forgot:hover {
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .lg-or {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    margin: var(--space-5) 0;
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

  .lg-foot {
    display: flex;
    justify-content: center;
    gap: var(--space-3);
    font-size: 11px;
    color: var(--ink-subtle);
  }
  .lg-foot a {
    color: inherit;
    text-decoration: none;
  }
  .lg-foot a:hover {
    color: var(--ink);
  }

  .lg-art {
    position: relative;
    min-width: 0;
    background: var(--bg-000);
    overflow: hidden;
  }
  .lg-art :global(.u-dither-img) {
    position: absolute;
    inset: 0;
    opacity: 0;
    transition: opacity 900ms var(--ease-out);
  }
  .lg-art :global(.u-dither-img.is-ready) {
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

  @keyframes lg-rise {
    from { opacity: 0; transform: translateY(6px); }
  }
  @keyframes lg-fade {
    from { opacity: 0; }
  }
  @keyframes lg-shake {
    20%, 60% { transform: translateX(-5px); }
    40%, 80% { transform: translateX(5px); }
  }
  @media (prefers-reduced-motion: reduce) {
    .lg-side,
    .lg-main > *,
    .is-shake {
      animation: none;
    }
  }
</style>
