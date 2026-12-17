<script lang="ts">
  /*
   * The chosen sign-in page: the huge outlined name as ground, the braille grain moving over it, a
   * scanned hex dump barely changing underneath, and the form in the middle without a grey box. "Accounts"
   * switches between the three real setups: SSO and local, SSO only, local accounts only
   * (kronos-auth runs without OIDC too). Submitting the local form shows the loading and the
   * error state.
   */
  import { fade, slide } from 'svelte/transition';
  import { AsciiLayer, Button, Icon, Input, KronosLogo, Segmented } from '$lib';

  let accounts = $state<'both' | 'sso' | 'local'>('both');
  /** Three ways to hold the form without a grey rounded box. */
  let frame = $state<'open' | 'line' | 'marks'>('open');
  const hasSso = $derived(accounts !== 'local');
  const hasLocal = $derived(accounts !== 'sso');

  let user = $state('');
  let pass = $state('');
  let busy = $state<'sso' | 'local' | null>(null);
  let error = $state('');

  function submit(e: SubmitEvent): void {
    e.preventDefault();
    if (busy) return;
    error = '';
    if (!user || !pass) {
      error = 'Enter your user name and password.';
      return;
    }
    busy = 'local';
    setTimeout(() => {
      busy = null;
      error = 'That user name and password do not match.';
    }, 900);
  }
  function sso(): void {
    busy = 'sso';
    setTimeout(() => (busy = null), 1400);
  }
</script>

<svelte:head><title>Sign in · Kronos lab</title></svelte:head>

<div class="si">
  <div class="si-hex"><AsciiLayer variant="hexdump" cell={12} strength={0.2} speed={0.12} /></div>
  <div class="si-grain"><AsciiLayer variant="grain" strength={0.22} speed={2} /></div>
  <div class="si-name" aria-hidden="true">Halcyon</div>

  <main class="si-center">
    <section class="si-card is-{frame}" aria-labelledby="si-title" in:fade={{ duration: 200 }}>
      {#if frame === 'marks'}<span class="si-mark tl"></span><span class="si-mark tr"></span><span class="si-mark bl"></span><span class="si-mark br"></span>{/if}
      <header class="si-head">
        <KronosLogo size={40} label="" />
        <h1 id="si-title">Sign in to Halcyon</h1>
        <p>{hasSso ? 'Use your group account to reach your game servers.' : 'Use the account your admin set up for you.'}</p>
      </header>

      {#if hasSso}
        <Button variant="primary" block iconRight="arrow-right" loading={busy === 'sso'} onclick={sso}>Continue with Authentik</Button>
      {/if}

      {#if hasSso && hasLocal}
        <div class="si-or"><span>or</span></div>
      {/if}

      {#if hasLocal}
        <form class="si-form" onsubmit={submit} novalidate>
          <Input label="User name" bind:value={user} autocomplete="username" spellcheck={false} />
          <Input label="Password" type="password" bind:value={pass} autocomplete="current-password" />
          {#if error}
            <p class="si-error" role="alert" transition:slide={{ duration: 160 }}><Icon name="alert-circle" size={14} />{error}</p>
          {/if}
          <Button type="submit" variant={hasSso ? 'secondary' : 'primary'} block loading={busy === 'local'}>Sign in</Button>
        </form>
      {/if}
    </section>
    <p class="si-help">Trouble signing in? Ask whoever runs this server.</p>
  </main>

  <nav class="lab-switch" aria-label="Preview">
    <a href="/lab" class="lab-switch-home">Lab</a>
    <Segmented
      items={[{ value: 'open', label: 'No frame' }, { value: 'line', label: 'Black, hairline' }, { value: 'marks', label: 'Corner marks' }]}
      value={frame}
      onchange={(x) => (frame = x as 'open' | 'line' | 'marks')}
    />
    <Segmented
      items={[{ value: 'both', label: 'SSO and local' }, { value: 'sso', label: 'SSO only' }, { value: 'local', label: 'Local only' }]}
      value={accounts}
      onchange={(x) => {
        accounts = x as 'both' | 'sso' | 'local';
        error = '';
      }}
    />
  </nav>
</div>

<style>
  .si { position: relative; min-height: 100vh; background: var(--bg-000); color: var(--ink); overflow: hidden; }
  /* Underneath, barely changing; strongest at the edges, gone around the card. */
  .si-hex { position: absolute; inset: 0; mask-image: radial-gradient(ellipse 60% 60% at 50% 45%, transparent 22%, black 78%); }
  /* The grain moves over it, calm around the content, denser at the edges. */
  .si-grain { position: absolute; inset: 0; mask-image: radial-gradient(ellipse 75% 70% at 50% 50%, transparent 30%, black 85%); }
  .si-name { position: absolute; left: -2vw; bottom: -4vw; font-size: 30vw; line-height: 0.8; font-weight: 700; letter-spacing: -0.06em; color: transparent; -webkit-text-stroke: 1px var(--line-strong); white-space: nowrap; pointer-events: none; user-select: none; }

  .si-center { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-5); min-height: 100vh; padding: var(--space-12) var(--space-4) calc(var(--space-12) * 2); }

  /*
   * No grey box. The form stands on the page's own black; the backgrounds are already masked away
   * around it. Three ways to hold it: nothing at all, a black panel with a hairline and small
   * corners, or only four corner marks like a viewfinder.
   */
  .si-card { position: relative; display: flex; flex-direction: column; gap: var(--space-5); width: min(360px, 100%); }
  .si-card.is-line { width: min(400px, 100%); padding: var(--space-8) var(--space-8) var(--space-8); border-radius: 6px; background: var(--bg-000); box-shadow: inset 0 0 0 1px var(--line-strong), 0 0 0 12px color-mix(in srgb, var(--bg-000) 70%, transparent); }
  .si-card.is-marks { width: min(400px, 100%); padding: var(--space-8) var(--space-8) var(--space-8); background: color-mix(in srgb, var(--bg-000) 85%, transparent); }
  .si-mark { position: absolute; width: 14px; height: 14px; border: 0 solid var(--ink-subtle); pointer-events: none; }
  .si-mark.tl { top: 0; left: 0; border-top-width: 1px; border-left-width: 1px; }
  .si-mark.tr { top: 0; right: 0; border-top-width: 1px; border-right-width: 1px; }
  .si-mark.bl { bottom: 0; left: 0; border-bottom-width: 1px; border-left-width: 1px; }
  .si-mark.br { bottom: 0; right: 0; border-bottom-width: 1px; border-right-width: 1px; }

  .si-head { display: flex; flex-direction: column; align-items: center; margin-bottom: var(--space-2); text-align: center; }
  .si-head h1 { margin: var(--space-5) 0 var(--space-2); font-size: 22px; line-height: 28px; font-weight: 600; letter-spacing: -0.015em; }
  .si-head p { margin: 0; max-width: 30ch; font-size: 14px; line-height: 21px; color: var(--ink-muted); }

  .si-or { display: flex; align-items: center; gap: var(--space-4); font-size: 13px; color: var(--ink-subtle); }
  .si-or::before, .si-or::after { content: ''; flex: 1; height: 1px; background: var(--line); }

  .si-form { display: flex; flex-direction: column; gap: var(--space-4); }
  .si-error { display: flex; align-items: center; gap: var(--space-2); margin: -2px 0 0; font-size: 13px; line-height: 18px; color: var(--danger); }

  .si-help { margin: 0; font-size: 13px; color: var(--ink-subtle); }

  .lab-switch { position: fixed; bottom: 12px; left: 50%; translate: -50% 0; z-index: 50; display: flex; align-items: center; gap: var(--space-2); padding: var(--space-1); border-radius: 12px; background: var(--bg-100); box-shadow: inset 0 0 0 1px var(--line-strong), 0 8px 24px rgb(0 0 0 / 0.3); font-size: 13px; }
  .lab-switch-home { display: grid; place-items: center; height: 28px; padding: 0 var(--space-3); border-radius: 8px; color: var(--ink-muted); text-decoration: none; }
  .lab-switch-home:hover { background: var(--bg-200); color: var(--ink); }
</style>
