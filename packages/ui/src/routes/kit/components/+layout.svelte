<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { SubNav, ThemeMenu, ToastViewport } from '$lib';
  import { installForcedStates } from '../../../demo/gallery/force.js';
  import { PAGES } from '../../../demo/gallery/pages.js';

  let { children }: { children: Snippet } = $props();
  const active = $derived(page.url.pathname.split('/')[3] ?? '');

  $effect(() => {
    void active;
    // Styles of a page arrive with it.
    void tick().then(installForcedStates);
  });
</script>

<svelte:head><title>Kit components</title></svelte:head>
<ToastViewport />
<div class="gallery">
  <header>
    <SubNav {active} items={PAGES.map((p) => ({ id: p.id, label: p.label, href: `/kit/components/${p.id}` }))} />
    <ThemeMenu />
  </header>
  <main>{@render children()}</main>
</div>

<style>
  .gallery { padding: 0 var(--space-6) var(--space-12, 48px); }
  header { position: sticky; top: 0; z-index: 40; display: flex; align-items: center; gap: var(--space-4); padding: var(--space-2) 0; background: var(--bg-000); border-bottom: 1px solid var(--line); }
  header > :global(:first-child) { flex: 1; min-width: 0; }
  main > :global(.spec:first-child) { border-top: 0; }
  @media (max-width: 480px) { .gallery { padding-inline: var(--space-4); } }
</style>
