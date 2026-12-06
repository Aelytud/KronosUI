<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Avatar, Icon, ToastViewport, Tooltip } from '$lib';
  import { account } from './account.svelte.js';

  /** Chrome for the standalone demo apps: back to the launcher, a title, the person. */
  interface Props {
    title: string;
    sub?: string;
    actions?: Snippet;
    children: Snippet;
    wide?: boolean;
  }
  let { title, sub, actions, children, wide = false }: Props = $props();
</script>

<div class="af">
  <header class="af-bar">
    <Tooltip label="All apps" side="bottom">
      <a class="af-back" href="/apps" aria-label="All apps"><Icon name="grid" size={18} /></a>
    </Tooltip>
    <div class="af-title">
      <span>{title}</span>
      {#if sub}<span class="af-sub">{sub}</span>{/if}
    </div>
    <span class="af-spacer"></span>
    {@render actions?.()}
    <a class="af-me" href="/account" aria-label="Your account"><Avatar name={account.profile.displayName} email={account.profile.email} size={28} /></a>
  </header>
  <main class={['af-main', wide && 'is-wide'].filter(Boolean).join(' ')}>{@render children()}</main>
</div>
<ToastViewport />

<style>
  .af {
    min-height: 100vh;
    background: var(--bg-000);
  }
  .af-bar {
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 12px;
    height: 56px;
    padding: 0 20px;
    border-bottom: 1px solid var(--line);
    background: color-mix(in srgb, var(--bg-000) 85%, transparent);
    backdrop-filter: blur(12px);
  }
  .af-back,
  .af-me {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 8px;
    color: var(--ink-muted);
    transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out);
  }
  .af-back:hover {
    background: var(--hover);
    color: var(--ink);
  }
  .af-me {
    border-radius: 50%;
  }
  .af-title {
    display: flex;
    align-items: baseline;
    gap: 10px;
    min-width: 0;
    font-size: 15px;
    font-weight: 600;
  }
  .af-sub {
    font-size: 13px;
    font-weight: 400;
    color: var(--ink-muted);
  }
  .af-spacer {
    flex: 1;
  }
  .af-main {
    max-width: 1240px;
    margin: 0 auto;
    padding: 28px 24px 64px;
  }
  .af-main.is-wide {
    max-width: 1440px;
  }
</style>
