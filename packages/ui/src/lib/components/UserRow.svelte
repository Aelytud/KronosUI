<script lang="ts">
  interface Props {
    name: string;
    email?: string;
    onclick?: () => void;
  }

  let { name, email, onclick }: Props = $props();
</script>

<button type="button" class="u-user" {onclick}>
  <span class="u-user-name">{name}</span>
  {#if email}
    <span class="u-user-sub">{email}</span>
  {/if}
</button>
