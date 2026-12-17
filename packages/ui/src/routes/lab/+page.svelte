<svelte:head><title>Kronos lab</title></svelte:head>

<main class="lab-index">
  <h1>Kronos lab</h1>
  <p>Drafts to choose from before anything goes into the kit.</p>
  <ul>
    <li><a href="/lab/login2"><strong>Sign-in page</strong><span>The chosen one. SSO only, local only or both; submit to see loading and errors.</span></a></li>
    <li><a href="/lab/ascii2"><strong>ASCII backgrounds</strong><span>The seven kept; four react to the pointer.</span></a></li>
  </ul>
</main>

<style>
  .lab-index { min-height: 100vh; padding: calc(var(--space-8) * 2) var(--space-12); background: var(--bg-000); color: var(--ink); }
  h1 { margin: 0 0 var(--space-2); font-size: 28px; font-weight: 600; letter-spacing: -0.02em; }
  p { margin: 0 0 var(--space-8); color: var(--ink-muted); }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); max-width: 560px; }
  a { display: flex; flex-direction: column; gap: var(--space-1); padding: var(--space-5) var(--space-5); border-radius: 14px; background: var(--bg-100); box-shadow: inset 0 0 0 1px var(--line-strong); color: inherit; text-decoration: none; transition: box-shadow 120ms ease; }
  a:hover { box-shadow: inset 0 0 0 1px var(--ink-subtle); }
  strong { font-size: 16px; font-weight: 600; }
  span { font-size: 14px; color: var(--ink-muted); }
</style>
