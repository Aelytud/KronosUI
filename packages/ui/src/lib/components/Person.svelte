<script lang="ts">
  import Avatar from './Avatar.svelte';
  import Icon from './Icon.svelte';

  /** A person or group in a list: picture, name and one quiet line. */
  interface Props {
    name: string;
    sub?: string;
    email?: string;
    kind?: 'user' | 'group';
    size?: number;
  }
  let { name, sub, email, kind = 'user', size = 24 }: Props = $props();
</script>

<span class="u-person">
  {#if kind === 'group'}
    <span class="u-person-group" style:width="{size}px" style:height="{size}px"><Icon name="users" size={Math.round(size * 0.58)} /></span>
  {:else}
    <Avatar {name} {email} {size} />
  {/if}
  <span class="u-person-text">
    <span class="u-person-name">{name}</span>
    {#if sub}<span class="u-person-sub">{sub}</span>{/if}
  </span>
</span>
