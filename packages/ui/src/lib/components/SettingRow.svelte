<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * One setting: what it is and what it does on the left, the control on
   * the right. Use for settings that apply at once (Switch, Select,
   * Segmented); forms that are saved with a button use fields instead.
   */
  interface Props {
    title: string;
    description?: string;
    /** Extra state under the description, e.g. "Changed 3 min ago". */
    note?: string;
    id?: string;
    children?: Snippet;
  }

  let { title, description, note, id, children }: Props = $props();
</script>

<div class="u-setting" {id}>
  <div class="u-setting-text">
    <span class="u-setting-title">{title}</span>
    {#if description}
      <span class="u-setting-desc">{description}</span>
    {/if}
    {#if note}
      <span class="u-setting-note">{note}</span>
    {/if}
  </div>
  {#if children}
    <div class="u-setting-control">{@render children()}</div>
  {/if}
</div>
