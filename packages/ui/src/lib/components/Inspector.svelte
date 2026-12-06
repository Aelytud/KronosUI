<script lang="ts">
  import type { Snippet } from 'svelte';
  import { registerHotkey } from '../platform/hotkeys.svelte.js';
  import Button from './Button.svelte';

  interface Props {
    title: string;
    subtitle?: string;
    status?: Snippet;
    actions?: Snippet;
    /** Shows a close button and closes on Esc. */
    onclose?: () => void;
    /** Identity of what is shown; the content cross-fades when it changes. Defaults to the title. */
    key?: unknown;
    children?: Snippet;
  }

  let { title, subtitle, status, actions, onclose, key, children }: Props = $props();
  const identity = $derived(key ?? title);

  $effect(() => {
    if (!onclose) return;
    const close = onclose;
    return registerHotkey('esc', () => close(), {
      label: 'Close details',
      // Leave Esc to dialogs and menus while one is open.
      when: () => !document.querySelector('[role="dialog"], .u-dropdown.is-open')
    });
  });
</script>

<aside class="u-inspector" aria-label={title}>
  {#key identity}
  <div class="u-inspector-swap">
  <div class="u-inspector-head">
    <div class="u-inspector-title">
      <span class="u-inspector-name">{title}</span>
      {#if status}
        {@render status()}
      {/if}
      {#if onclose}
        <Button size="sm" variant="ghost" icon="x" label="Close" shortcut="esc" class="u-inspector-close" onclick={onclose} />
      {/if}
    </div>
    {#if subtitle}
      <div class="u-inspector-sub">{subtitle}</div>
    {/if}
    {#if actions}
      <div class="u-inspector-actions">{@render actions()}</div>
    {/if}
  </div>
  {#if children}
    {@render children()}
  {/if}
  </div>
  {/key}
</aside>
