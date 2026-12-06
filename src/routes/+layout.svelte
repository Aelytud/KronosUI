<script lang="ts">
  import '../app.css';
  import type { Snippet } from 'svelte';
  import { initKronosTheme } from '$lib';
  import { connect } from '../demo/store.svelte.js';

  let { children }: { children: Snippet } = $props();

  $effect(() => {
    void initKronosTheme();
  });
  $effect(() => connect());
</script>

{@render children()}
