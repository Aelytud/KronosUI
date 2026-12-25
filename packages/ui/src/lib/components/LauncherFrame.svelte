<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { MenuItem } from '../platform/types.js';
  import AccountPanel from './AccountPanel.svelte';

  /**
   * Frame of a start page (Autoland, Keto): no sidebar, a slim bar with the app on the left and
   * the person on the right, and the page on one sheet.
   */
  interface Props {
    name: string;
    /** Quiet text behind the name, e.g. the domain. */
    sub?: string;
    logo?: string;
    href?: string;
    principal?: { username: string; displayName?: string | null; email?: string | null } | null;
    accountItems?: MenuItem[];
    /** Buttons between the name and the account. */
    actions?: Snippet;
    /** Drawing at the foot of the sheet, usually an AsciiLayer. */
    ground?: Snippet;
    groundHeight?: string;
    /** Picture or colour behind the whole sheet; the bar on top turns translucent. */
    backdrop?: Snippet;
    children?: Snippet;
  }
  let { name, sub, logo = '/logo.svg', href = '/', principal, accountItems = [], actions, ground, groundHeight, backdrop, children }: Props = $props();
</script>

<div class={['u-launch', actions ? 'has-actions' : '', backdrop ? 'has-backdrop' : ''].filter(Boolean).join(' ')}>
  <div class="u-launch-sheet">
    {#if backdrop}<div class="u-launch-backdrop" aria-hidden="true">{@render backdrop()}</div>{/if}
    {#if ground}<div class="u-launch-ground" style:--ground-h={groundHeight} aria-hidden="true">{@render ground()}</div>{/if}
    <header class="u-launch-top">
      <a class="u-launch-brand" {href} aria-label="{name} home">
        <img src={logo} alt="" width="32" height="32" />
        <span class="u-launch-name">{name}</span>
        {#if sub}<span class="u-launch-sub">{sub}</span>{/if}
      </a>
      <div class="u-launch-right">
        {@render actions?.()}
        <AccountPanel
          placement="topbar"
          name={principal?.displayName || principal?.username || 'Signed in'}
          sub={principal?.username}
          email={principal?.email ?? undefined}
          items={accountItems}
        />
      </div>
    </header>
    <main class="u-launch-main">{@render children?.()}</main>
  </div>
</div>
