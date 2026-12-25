<script lang="ts">
  import { PAGES } from '../../../demo/gallery/pages.js';
</script>

<h1 class="u-type-title">Kit components</h1>
<p class="u-muted">Every component in every state. Run <code>node scripts/check-ui.mjs</code> after a change.</p>
<ul>
  {#each PAGES as p (p.id)}<li><a href={`/kit/components/${p.id}`}>{p.label}</a></li>{/each}
  <li><a href="/kit/dashboard">Dashboard grid</a></li>
  <li><a href="/kit/launcher">Start page</a></li>
  <li><a href="/kit/login">Sign-in page</a></li>
</ul>

<style>
  h1 { margin: var(--space-6) 0 var(--space-2); }
  ul { margin: var(--space-4) 0; padding: 0; list-style: none; line-height: 28px; }
</style>
