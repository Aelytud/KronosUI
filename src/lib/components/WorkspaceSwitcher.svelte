<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    name: string;
    sub?: string;
    onclick?: () => void;
  }

  let { name, sub, onclick }: Props = $props();
</script>

<button type="button" class="u-switcher" {onclick}>
  <span class="u-wordmark">{name}</span>
  {#if sub}
    <span class="u-switcher-sub">{sub}</span>
  {/if}
  <Icon name="chevrons-up-down" />
</button>
