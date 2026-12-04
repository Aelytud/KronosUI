<script lang="ts">
  import {
    Button,
    CodeBlock,
    FileDrop,
    PageHeader,
    Section,
    Tree,
    TreeRow
  } from '$lib';
  import {
    getBackend,
    uploadManifestFiles,
    uploadSampleManifest
  } from '../mock-backend.svelte.js';

  const backend = getBackend();

  let selectedPath = $state<string | null>(null);

  const activeManifest = $derived(
    backend.manifests.find((m) => m.path === selectedPath) ?? backend.manifests[0] ?? null
  );
</script>

<div class="u-main-col">
  <PageHeader
    breadcrumbs={[{ label: backend.cluster.name }, { label: 'Manifests' }]}
    title="Manifests & uploads"
    description="Browse GitOps CRDs or drop YAML manifests to stage them into {backend.cluster.name}."
  >
    {#snippet actions()}
      <Button variant="secondary" icon="plus" onclick={uploadSampleManifest}>
        Simulate YAML upload
      </Button>
    {/snippet}
  </PageHeader>

  <div class="u-main-body">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Section title="GitOps repository" aside="{backend.manifests.length} files">
        <Tree>
          <TreeRow muted>deploy/{backend.cluster.name}</TreeRow>
          {#each backend.manifests as item, idx}
            <TreeRow
              depth={1}
              lastChild={idx === backend.manifests.length - 1}
              meta={item.size}
              active={activeManifest?.path === item.path}
              onclick={() => (selectedPath = item.path)}
            >
              {item.path}
            </TreeRow>
          {/each}
        </Tree>

        {#if activeManifest}
          <CodeBlock code={activeManifest.content} />
        {/if}
      </Section>

      <Section title="Upload manifests">
        <FileDrop
          label="Drop YAML or archive bundles"
          files={backend.uploadFiles}
          onfiles={(files) => uploadManifestFiles(files)}
        />
      </Section>
    </div>
  </div>
</div>
