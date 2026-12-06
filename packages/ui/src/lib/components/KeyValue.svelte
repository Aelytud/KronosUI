<script lang="ts">
  import type { KeyValueItem } from '../platform/types.js';
  import CopyValue from './CopyValue.svelte';

  interface Props {
    items: KeyValueItem[];
  }

  let { items }: Props = $props();
</script>

<dl class="u-kv">
  {#each items as item}
    <dt>{item.label}</dt>
    <dd class={item.mono ? 'is-mono' : ''}>
      {#if item.copy}
        <CopyValue
          value={String(item.value)}
          copy={typeof item.copy === 'string' ? item.copy : String(item.value)}
          mono={item.mono ?? true}
        />
      {:else}
        {item.value}
      {/if}
    </dd>
  {/each}
</dl>
