<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    Button,
    Checkbox,
    CodeBlock,
    DatePicker,
    Input,
    MultiSelect,
    NumberInput,
    PageHeader,
    RadioGroup,
    Section,
    Select,
    Slider,
    Steps,
    Textarea,
    TimePicker
  } from '$lib';
  import { deployWorkload, getBackend, type HostItem } from '../mock-backend.svelte.js';

  const backend = getBackend();

  let step = $state(0);
  let deploying = $state(false);

  let name = $state('keto-edge-04');
  let kind = $state<HostItem['kind']>('K8s');
  let node = $state('pve-02');
  let persistence = $state('persistent');
  let cpu = $state(4);
  let memory = $state(16);
  let tags = $state<string[]>(['keto', 'gpu']);
  let scheduleDate = $state<Date | null>(new Date());
  let scheduleTime = $state('03:15');
  let prepull = $state(true);
  let notes = $state('Dedicated Selkies 2.x GPU runner with automatic snapshot.');

  const previewYaml = $derived(
    [
      'apiVersion: keto.io/v1alpha1',
      'kind: Workspace',
      'metadata:',
      `  name: ${name || 'unnamed'}`,
      `  cluster: ${backend.cluster.name}`,
      'spec:',
      `  runtime: ${kind}`,
      `  nodeSelector: ${node}`,
      `  persistence: ${persistence}`,
      `  prepull: ${prepull}`,
      `  resources: { cpu: "${cpu}", memory: "${memory}Gi" }`,
      `  tags: [${tags.join(', ')}]`,
      `  maintenanceWindow: "${scheduleTime} CET"`
    ].join('\n')
  );

  async function handleDeploy(): Promise<void> {
    deploying = true;
    await deployWorkload({
      name,
      kind,
      node,
      memMax: memory,
      tags,
      onStep: (s) => (step = s)
    });
    deploying = false;
    await goto('/hosts');
  }
</script>

<div class="u-main-col">
  <PageHeader
    breadcrumbs={[{ label: backend.cluster.name }, { label: 'Deploy' }]}
    title="Deploy workload"
    description="Provision a new VM, container, or Kubernetes workload into {backend.cluster.name}."
  >
    {#snippet actions()}
      <Button variant="ghost" onclick={() => void goto('/hosts')}>Cancel</Button>
      <Button
        variant="primary"
        shortcut="mod+enter"
        loading={deploying}
        onclick={handleDeploy}
      >
        {deploying ? 'Deploying…' : 'Deploy workload'}
      </Button>
    {/snippet}
  </PageHeader>

  <div class="u-main-body">
    <Steps
      current={step}
      running={deploying}
      onselect={(i) => {
        if (!deploying) step = i;
      }}
      items={[
        { label: 'Identity & placement', hint: 'Hostname, runtime, node' },
        { label: 'Resources & schedule', hint: 'Compute, backup window', progress: deploying ? 68 : undefined },
        { label: 'Review & manifest', hint: 'Apply to cluster' }
      ]}
    />

    {#if step === 0}
      <Section title="Identity & placement">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
          <Input label="Workload name" bind:value={name} mono hint="Lowercase DNS label" />
          <Select
            label="Target node"
            bind:value={node}
            options={
              backend.clusterId === 'prod-eu'
                ? [
                    { value: 'pve-01', label: 'pve-01', hint: 'Core' },
                    { value: 'pve-02', label: 'pve-02', hint: 'RTX 4090' }
                  ]
                : [{ value: 'lab-01', label: 'lab-01', hint: 'k3s-dev' }]
            }
          />
          <Select
            label="Runtime kind"
            value={kind}
            onchange={(v) => (kind = v as HostItem['kind'])}
            options={[
              { value: 'K8s', label: 'Kubernetes Pod' },
              { value: 'VM', label: 'QEMU VM' },
              { value: 'CT', label: 'LXC Container' }
            ]}
          />
          <MultiSelect
            label="Tags"
            bind:value={tags}
            options={[
              { value: 'keto', label: 'keto' },
              { value: 'gpu', label: 'gpu' },
              { value: 'halcyon', label: 'halcyon' },
              { value: 'edge', label: 'edge' },
              { value: 'storage', label: 'storage' }
            ]}
          />
          <div class="md:col-span-2">
            <RadioGroup
              label="Storage persistence"
              bind:value={persistence}
              options={[
                { value: 'persistent', label: 'Persistent PVC', description: 'Retain /config on Longhorn ZFS' },
                { value: 'ephemeral', label: 'Ephemeral', description: 'Recreate clean on every start' }
              ]}
            />
          </div>
        </div>
      </Section>
    {:else if step === 1}
      <Section title="Compute & maintenance window">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
          <NumberInput label="CPU cores" bind:value={cpu} min={1} max={32} unit="vCPU" />
          <Slider label="Memory limit" bind:value={memory} min={2} max={64} step={2} unit="GB" />
          <DatePicker label="Backup start date" bind:value={scheduleDate} />
          <TimePicker label="Maintenance window" bind:value={scheduleTime} zone="CET" />
          <div class="md:col-span-2">
            <Checkbox
              label="Prepull container image"
              description="Warm image cache across cluster nodes before scheduling"
              bind:checked={prepull}
            />
          </div>
          <div class="md:col-span-2">
            <Textarea label="Operator notes" bind:value={notes} maxlength={160} />
          </div>
        </div>
      </Section>
    {:else}
      <Section title="Generated manifest" aside="Ready to apply to {backend.cluster.name}">
        <div class="max-w-3xl">
          <CodeBlock code={previewYaml} />
        </div>
      </Section>
    {/if}

    <div class="flex items-center gap-2">
      {#if step > 0}
        <Button variant="ghost" disabled={deploying} onclick={() => (step -= 1)}>Previous</Button>
      {/if}
      {#if step < 2}
        <Button variant="secondary" onclick={() => (step += 1)}>Continue</Button>
      {/if}
    </div>
  </div>
</div>
