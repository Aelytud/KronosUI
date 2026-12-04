<script lang="ts">
  interface Props {
    method: string;
  }

  let { method }: Props = $props();
  const isDanger = $derived(method.toUpperCase() === 'DELETE');
</script>

<span class={['u-method', isDanger ? 'is-danger' : ''].filter(Boolean).join(' ')}>
  {method.toUpperCase()}
</span>
