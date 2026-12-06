<script lang="ts">
  import { Button, Dialog, Status } from '$lib';
  import { api } from './store.svelte.js';
  import { HOST_TONE } from './tones.js';
  import type { Host } from './types.js';

  interface Props {
    open?: boolean;
    host: Host | null;
  }

  let { open = $bindable(false), host }: Props = $props();

  let cmd = $state('');
  let buffer = $state<string[]>([]);
  let termBody = $state<HTMLDivElement | null>(null);
  let cmdInput = $state<HTMLInputElement | null>(null);

  $effect(() => {
    if (open && host) {
      buffer = [
        `Connected to ${host.name} (${host.ip})`,
        `Type "help" for the built-in commands.`
      ];
      queueMicrotask(() => cmdInput?.focus());
    }
  });

  let running = $state(false);

  async function runCommand(text?: string): Promise<void> {
    const raw = (text ?? cmd).trim();
    if (!host || !raw || running) return;
    if (raw.toLowerCase() === 'clear') {
      buffer = [];
      cmd = '';
      return;
    }
    buffer = [...buffer, `elia@${host.name}:~# ${raw}`];
    if (!text) cmd = '';
    running = true;
    try {
      const { output } = await api.exec(host.id, raw);
      buffer = [...buffer, ...output];
    } catch (err) {
      buffer = [...buffer, `error: ${(err as Error).message}`];
    } finally {
      running = false;
    }
    queueMicrotask(() => {
      if (termBody) termBody.scrollTop = termBody.scrollHeight;
    });
  }
</script>

<Dialog
  bind:open
  title={host ? `Console · ${host.name}` : 'Console'}
  description={host ? `${host.kind} ${host.id} · ${host.ip} · ${host.node}` : undefined}
  maxWidth="660px"
>
  {#if host}
    <div class="term-head">
      <Status tone={HOST_TONE[host.state]}>
        {host.state}
      </Status>
      <div class="flex items-center gap-1">
        <Button size="sm" variant="ghost" onclick={() => runCommand('status')}>status</Button>
        <Button size="sm" variant="ghost" onclick={() => runCommand('ps')}>ps</Button>
        <Button size="sm" variant="ghost" onclick={() => runCommand('df -h')}>df -h</Button>
        <Button size="sm" variant="ghost" onclick={() => runCommand('help')}>help</Button>
      </div>
    </div>

    <div bind:this={termBody} class="term-screen">
      {#each buffer as line}
        <div class="term-line">{line}</div>
      {/each}
    </div>

    <form
      class="term-prompt"
      onsubmit={(e) => {
        e.preventDefault();
        runCommand();
      }}
    >
      <span class="term-user">elia@{host.name}:~#</span>
      <input
        bind:this={cmdInput}
        type="text"
        bind:value={cmd}
        placeholder="Enter command…"
        aria-label="Terminal command"
      />
      <Button size="sm" variant="primary" type="submit" loading={running}>Run</Button>
    </form>
  {/if}

  {#snippet footer()}
    <Button variant="ghost" onclick={() => (open = false)}>Close</Button>
  {/snippet}
</Dialog>

<style>
  .term-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .term-screen {
    height: 240px;
    overflow: auto;
    padding: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--bg-000);
    font-family: var(--font-mono);
    font-size: 13px;
    line-height: 20px;
    color: var(--ink);
  }

  .term-line {
    white-space: pre-wrap;
    word-break: break-word;
  }

  .term-prompt {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: 4px 4px 4px 10px;
    border: 1px solid var(--control-border);
    border-radius: var(--radius-md);
    background: var(--bg-200);
  }

  .term-prompt:focus-within {
    border-color: var(--control-border-active);
  }

  .term-user {
    font-family: var(--font-mono);
    font-size: 13px;
    color: var(--ink-muted);
    white-space: nowrap;
  }

  .term-prompt input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: transparent;
    font-family: var(--font-mono);
    font-size: 13px;
    color: var(--ink);
  }

  .term-prompt input:focus-visible {
    outline: 0;
  }
</style>
