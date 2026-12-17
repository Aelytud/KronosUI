<script lang="ts">
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { scale } from 'svelte/transition';
  import { reducedMotion } from '../platform/motion.js';
  import {
    getKronosTheme,
    isDarkTheme,
    setKronosTheme
  } from '../platform/theme.svelte.js';
  import { KRONOS_THEMES, type KronosThemeId } from '../tokens.js';
  import Icon from './Icon.svelte';

  interface Props {
    cookieDomain?: string;
    align?: 'start' | 'end';
    class?: string;
    onchange?: (theme: KronosThemeId) => void;
  }

  let { cookieDomain, align = 'end', class: className = '', onchange }: Props = $props();

  let open = $state(false);
  let rootEl = $state<HTMLDivElement | null>(null);
  const theme = $derived(getKronosTheme());
  const isDark = $derived(isDarkTheme(theme));
  const dur = (ms: number) => (reducedMotion() ? 0 : ms);

  function choose(id: KronosThemeId): void {
    setKronosTheme(id, cookieDomain);
    onchange?.(id);
    open = false;
  }

  $effect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootEl && e.target instanceof Node && !rootEl.contains(e.target)) open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') open = false;
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  });
</script>

<div bind:this={rootEl} class={['u-theme-menu', className].filter(Boolean).join(' ')}>
  <button
    type="button"
    class={['u-theme-menu-btn', open ? 'is-open' : ''].filter(Boolean).join(' ')}
    aria-haspopup="menu"
    aria-expanded={open}
    aria-label="Choose color theme"
    title="Theme"
    onclick={() => (open = !open)}
  >
    <Icon name={isDark ? 'moon' : 'sun'} size={16} />
  </button>

  {#if open}
    <div
      class={['u-menu', 'u-theme-menu-pop', align === 'start' ? 'is-start' : 'is-end'].join(' ')}
      role="menu"
      in:scale={{ start: 0.96, opacity: 0, duration: dur(140), easing: cubicOut }}
      out:scale={{ start: 0.97, opacity: 0, duration: dur(100), easing: cubicIn }}
    >
      <div class="u-menu-heading">Theme</div>
      <div class="u-acct-themes" role="radiogroup" aria-label="Theme">
        {#each KRONOS_THEMES as t (t.id)}
          <button
            type="button"
            role="radio"
            aria-checked={theme === t.id}
            class={['u-acct-theme', theme === t.id ? 'is-on' : ''].filter(Boolean).join(' ')}
            onclick={() => choose(t.id)}
          >
            <span class="u-acct-swatch" data-swatch={t.id} aria-hidden="true"><i></i></span>
            <span>{t.name}</span>
          </button>
        {/each}
      </div>
    </div>
  {/if}
</div>
