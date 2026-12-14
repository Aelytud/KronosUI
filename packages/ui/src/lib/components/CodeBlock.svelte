<script lang="ts">
  interface Props {
    code: string;
    /** Small caption in the bar above the code, e.g. `YAML`. */
    label?: string;
  }

  let { code, label }: Props = $props();
  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | null = null;

  async function copy(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    await navigator.clipboard.writeText(code);
    copied = true;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      copied = false;
    }, 1500);
  }
</script>

<div class="u-code">
  <div class="u-code-bar">
    <span class="u-code-label">{label ?? ''}</span>
    <button type="button" class="u-code-copy" onclick={copy}>
      {copied ? 'Copied' : 'Copy'}
    </button>
  </div>
  <pre><code>{code}</code></pre>
</div>
