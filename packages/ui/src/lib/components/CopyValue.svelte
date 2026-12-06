<script lang="ts">
  import Button from './Button.svelte';

  interface Props {
    value: string;
    copy?: string;
    label?: string;
    mono?: boolean;
  }

  let { value, copy, label = 'Copy', mono = true }: Props = $props();
  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | null = null;

  async function handleCopy(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    await navigator.clipboard.writeText(copy ?? value);
    copied = true;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      copied = false;
    }, 1500);
  }
</script>

<span class={['u-copy', mono ? 'is-mono' : '', copied ? 'is-done' : ''].filter(Boolean).join(' ')}>
  <span class="u-copy-value">{value}</span>
  <Button
    size="sm"
    variant="ghost"
    class="u-copy-btn"
    icon={copied ? 'check' : 'copy'}
    label={copied ? 'Copied' : label}
    tooltip={copied ? 'Copied' : label}
    onclick={(e: MouseEvent) => {
      e.stopPropagation();
      void handleCopy();
    }}
  />
</span>
