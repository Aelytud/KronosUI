<script lang="ts">
  import {
    KRONOS_THEMES,
    getKronosTheme,
    setKronosTheme,
    type KronosThemeId
  } from '../platform/theme.svelte.js';

  interface Props {
    value?: KronosThemeId;
    cookieDomain?: string;
    apply?: boolean;
    onchange?: (theme: KronosThemeId) => void;
  }

  let {
    value = $bindable(),
    cookieDomain,
    apply = true,
    onchange
  }: Props = $props();

  const activeTheme = $derived(value ?? getKronosTheme());

  function pick(id: KronosThemeId): void {
    value = id;
    if (apply) {
      setKronosTheme(id, cookieDomain);
    }
    onchange?.(id);
  }
</script>

<div class="u-themes" role="radiogroup" aria-label="Theme">
  {#each KRONOS_THEMES as theme}
    {@const active = activeTheme === theme.id}
    <button
      type="button"
      role="radio"
      aria-checked={active}
      class={['u-theme', active ? 'is-on' : ''].filter(Boolean).join(' ')}
      onclick={() => pick(theme.id)}
    >
      <div class="u-theme-prev" data-theme={theme.id}>
        <div class="u-tp-rail"></div>
        <div class="u-tp-pane">
          <div class="u-tp-l1"></div>
          <div class="u-tp-l2"></div>
          <div class="u-tp-chart">
            <i style:height="42%"></i>
            <i style:height="68%"></i>
            <i style:height="54%"></i>
            <i class="is-main" style:height="88%"></i>
            <i style:height="62%"></i>
          </div>
        </div>
        <div class="u-tp-sl"></div>
      </div>
      <div class="u-theme-text">
        <span class="u-theme-name">{theme.name}</span>
        <span class="u-theme-note">{theme.note}</span>
      </div>
    </button>
  {/each}
</div>
