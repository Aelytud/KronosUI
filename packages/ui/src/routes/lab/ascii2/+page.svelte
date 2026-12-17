<script lang="ts">
  import { AsciiLayer, ASCII_STYLES as STYLES, Button, Segmented } from '$lib';

  let open = $state<string | null>(null);
  let backdrop = $state<'plain' | 'form'>('form');
  const current = $derived(STYLES.find((s) => s.id === open) ?? null);

  function key(e: KeyboardEvent): void {
    if (!open) return;
    const i = STYLES.findIndex((s) => s.id === open);
    if (e.key === 'Escape') open = null;
    if (e.key === 'ArrowRight') open = STYLES[(i + 1) % STYLES.length]!.id;
    if (e.key === 'ArrowLeft') open = STYLES[(i - 1 + STYLES.length) % STYLES.length]!.id;
  }
</script>

<svelte:window onkeydown={key} />
<svelte:head><title>ASCII backgrounds · Kronos lab</title></svelte:head>

<main class="lab">
  <header class="lab-head">
    <a href="/lab" class="lab-back">Lab</a>
    <h1>ASCII backgrounds</h1>
    <p>The kit's background styles (AsciiLayer). Meant faintly, behind content; the last four react to the pointer, sonar and the hill also take clicks.</p>
  </header>

  <ul class="lab-grid">
    {#each STYLES as s, i (s.id)}
      <li>
        <button type="button" class="lab-tile" onclick={() => (open = s.id)}>
          <span class="lab-tile-art"><AsciiLayer variant={s.id} cell={11} strength={0.55} interactive={s.interactive} /></span>
          <span class="lab-tile-text">
            <strong><span class="lab-num">{String(i + 1).padStart(2, '0')}</span>{s.name}{#if s.interactive}<span class="lab-int">Interactive</span>{/if}</strong>
            <span>{s.idea}</span>
          </span>
        </button>
      </li>
    {/each}
  </ul>
</main>

{#if current}
  <div class="lab-full" role="dialog" aria-label={current.name}>
    {#key current.id}<AsciiLayer variant={current.id} cell={14} strength={0.32} interactive={current.interactive} />{/key}
    {#if backdrop === 'form'}
      <div class="lab-full-card">
        <strong>Sign in</strong>
        <span class="lab-fake-input">Username</span>
        <span class="lab-fake-input">Password</span>
        <span class="lab-fake-btn">Continue</span>
      </div>
    {/if}
    <div class="lab-full-bar">
      <span><b>{STYLES.findIndex((s) => s.id === current.id) + 1}</b> / {STYLES.length} · {current.name}</span>
      <Segmented items={[{ value: 'form', label: 'With a form' }, { value: 'plain', label: 'Background only' }]} value={backdrop} onchange={(v) => (backdrop = v as 'plain' | 'form')} />
      <Button size="sm" onclick={() => (open = null)}>Close</Button>
    </div>
  </div>
{/if}

<style>
  .lab { min-height: 100vh; padding: var(--space-12) var(--space-12) calc(var(--space-12) + var(--space-8)); background: var(--bg-000); color: var(--ink); }
  .lab-head { max-width: 760px; margin-bottom: var(--space-8); }
  .lab-back { font-size: 13px; color: var(--ink-muted); text-decoration: none; }
  .lab-back:hover { color: var(--ink); }
  .lab-head h1 { margin: var(--space-2) 0 var(--space-2); font-size: 28px; font-weight: 600; letter-spacing: -0.02em; }
  .lab-head p { margin: 0; font-size: 15px; line-height: 23px; color: var(--ink-muted); }
  .lab-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: var(--space-4); }
  .lab-tile { display: flex; flex-direction: column; width: 100%; padding: 0; border: 0; border-radius: 14px; background: var(--bg-100); box-shadow: inset 0 0 0 1px var(--line-strong); color: inherit; font: inherit; text-align: left; cursor: pointer; overflow: hidden; transition: box-shadow 140ms ease; }
  .lab-tile:hover { box-shadow: inset 0 0 0 1px var(--ink-subtle); }
  .lab-tile:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .lab-tile-art { position: relative; display: block; height: 180px; background: var(--bg-000); border-bottom: 1px solid var(--line); }
  .lab-tile-text { display: flex; flex-direction: column; gap: var(--space-1); padding: var(--space-3) var(--space-4) var(--space-4); }
  .lab-tile-text strong { font-size: 14px; font-weight: 600; }
  .lab-tile-text > span { font-size: 13px; line-height: 19px; color: var(--ink-muted); }
  .lab-int { margin-left: var(--space-2); font-size: 12px; font-weight: 500; color: var(--ink-subtle); }
  .lab-num { margin-right: var(--space-2); color: var(--ink-subtle); font-variant-numeric: tabular-nums; font-weight: 500; }

  .lab-full { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; background: var(--bg-000); color: var(--ink); }
  .lab-full-card { position: relative; display: flex; flex-direction: column; gap: var(--space-3); width: 340px; padding: var(--space-6); border-radius: 16px; background: var(--bg-100); box-shadow: inset 0 0 0 1px var(--line-strong), 0 24px 60px rgb(0 0 0 / 0.35); }
  .lab-full-card strong { margin-bottom: var(--space-2); font-size: 20px; font-weight: 600; }
  .lab-fake-input { height: 36px; padding: 0 var(--space-3); display: flex; align-items: center; border-radius: 8px; box-shadow: inset 0 0 0 1px var(--line-strong); background: var(--bg-000); font-size: 14px; color: var(--ink-subtle); }
  .lab-fake-btn { height: 36px; display: grid; place-items: center; border-radius: 8px; background: var(--ink); color: var(--bg-000); font-size: 14px; font-weight: 600; margin-top: var(--space-2); }
  .lab-full-bar { position: absolute; left: 50%; bottom: 24px; translate: -50% 0; display: flex; align-items: center; gap: var(--space-4); padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4); border-radius: 14px; background: var(--bg-100); box-shadow: inset 0 0 0 1px var(--line-strong); font-size: 13px; color: var(--ink-muted); white-space: nowrap; }
  .lab-full-bar b { color: var(--ink); font-weight: 600; }
</style>
