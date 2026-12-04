<script lang="ts">
  import {
    Button,
    CodeBlock,
    ErrorState,
    LogView,
    Method,
    PageHeader,
    Section,
    Switch,
    Tree,
    TreeRow
  } from '$lib';
  import { getBackend, runApiRequest } from '../mock-backend.svelte.js';

  const backend = getBackend();

  interface EndpointDef {
    method: 'GET' | 'POST';
    path: string;
    meta: string;
  }

  const ENDPOINTS: EndpointDef[] = [
    { method: 'GET', path: '/api/v1/workspaces', meta: '200 OK' },
    { method: 'GET', path: '/api/v1/capacity', meta: '200 OK' },
    { method: 'POST', path: '/api/v1/reconcile', meta: '202 Accepted' }
  ];

  let selected = $state<EndpointDef>(ENDPOINTS[0]!);
  let sending = $state(false);
  let responseBody = $state<string>('Click "Send request" to query the mock control plane.');
  let responseError = $state<string | null>(null);

  async function send(): Promise<void> {
    sending = true;
    responseError = null;
    const res = await runApiRequest(selected.method, selected.path);
    sending = false;
    if (res.ok) {
      responseBody = res.body;
    } else {
      responseError = res.error ?? 'Request failed';
    }
  }
</script>

<div class="u-main-col">
  <PageHeader
    breadcrumbs={[{ label: backend.cluster.name }, { label: 'Logs & API' }]}
    title="Logs & API explorer"
    description="Real-time audit trail of every cluster action alongside a live control-plane request tester."
  >
    {#snippet actions()}
      <Switch label="Simulate 504 timeout" bind:checked={backend.simulateApiFault} />
    {/snippet}
  </PageHeader>

  <div class="u-main-body">
    <Section title="Event & operator stream" aside="{backend.logs.length} lines">
      <LogView lines={backend.logs} height={280} />
    </Section>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Section title="Control-plane endpoints">
        <Tree>
          <TreeRow muted>{backend.cluster.name} · api-server :8080</TreeRow>
          {#each ENDPOINTS as ep, i}
            <TreeRow
              depth={1}
              lastChild={i === ENDPOINTS.length - 1}
              method={ep.method}
              meta={ep.meta}
              active={selected.path === ep.path}
              onclick={() => {
                selected = ep;
                responseError = null;
              }}
            >
              {ep.path}
            </TreeRow>
          {/each}
        </Tree>
      </Section>

      <Section title="Live response">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <Method method={selected.method} />
            <span class="u-mono">{selected.path}</span>
          </div>
          <Button size="sm" variant="primary" loading={sending} onclick={send}>
            {sending ? 'Sending…' : 'Send request'}
          </Button>
        </div>

        {#if responseError}
          <ErrorState
            title="Gateway timeout"
            description={responseError}
            code="{selected.method} {selected.path} -> 504 Gateway Timeout"
            onretry={send}
          />
        {:else}
          <CodeBlock code={responseBody} />
        {/if}
      </Section>
    </div>
  </div>
</div>
