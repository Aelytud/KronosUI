<script lang="ts">
  import { page } from '$app/state';
  import { AsciiField, Button } from '$lib';

  const missing = $derived(page.status === 404);
</script>

<div class="err">
  <AsciiField pattern="contours" animate fade="edges" />
  <div class="err-card">
    <span class="err-code">{page.status}</span>
    <h1>{missing ? 'Nothing at this address' : 'Something broke on our side'}</h1>
    <p>
      {#if missing}<code>{page.url.pathname}</code> is not a page in this console. It may have moved, or the link was cut short.{:else}{page.error?.message ?? 'An unexpected error.'} The status line says <code>{page.status}</code>.{/if}
    </p>
    <div class="err-actions">
      <Button variant="primary" href="/">Back to overview</Button>
      <Button variant="ghost" onclick={() => history.back()}>Go back</Button>
    </div>
  </div>
</div>

<style>
  .err {
    position: relative;
    isolation: isolate;
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: var(--space-6);
    background: var(--bg-000);
    overflow: hidden;
  }
  .err-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
    max-width: 460px;
    text-align: center;
    animation: err-in 500ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .err-code {
    font-family: var(--font-mono);
    font-size: 64px;
    line-height: 1;
    font-weight: 500;
    letter-spacing: -0.04em;
    color: var(--ink-subtle);
    margin-bottom: var(--space-2);
  }
  h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: var(--ink);
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 21px;
    color: var(--ink-muted);
  }
  code {
    font-family: var(--font-mono);
    font-size: 0.92em;
    color: var(--ink);
  }
  .err-actions {
    display: flex;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  @keyframes err-in {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
</style>
