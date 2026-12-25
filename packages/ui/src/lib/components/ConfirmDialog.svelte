<script lang="ts">
  import type { Snippet } from 'svelte';
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';

  interface Props {
    open?: boolean;
    inline?: boolean;
    title: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    tone?: 'danger' | 'neutral';
    loading?: boolean;
    onclose?: () => void;
    onconfirm?: () => void;
    children?: Snippet;
  }

  let {
    open = $bindable(false),
    inline = false,
    title,
    description,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    tone = 'neutral',
    loading = false,
    onclose,
    onconfirm,
    children
  }: Props = $props();

  function close(): void {
    open = false;
    onclose?.();
  }

  function confirm(): void {
    onconfirm?.();
  }
</script>

<!-- Children go through as they are: without any, the dialog has no empty body. -->
<Dialog bind:open {inline} {title} {description} {onclose} {children}>
  {#snippet footer()}
    <Button variant="ghost" onclick={close}>{cancelLabel}</Button>
    <Button
      variant={tone === 'danger' ? 'danger' : 'primary'}
      shortcut="mod+enter"
      {loading}
      onclick={confirm}
    >
      {confirmLabel}
    </Button>
  {/snippet}
</Dialog>
