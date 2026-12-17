<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    Button,
    Checkbox,
    CodeBlock,
    Input,
    MultiSelect,
    NumberInput,
    PageHeader,
    RadioGroup,
    Section,
    Select,
    Slider,
    Textarea,
    TimePicker,
    pushToast
  } from '$lib';
  import { ApiFailure, api, db } from '../../../../demo/store.svelte.js';
  import type { Host } from '../../../../demo/types.js';

  const nodes = $derived(
    [...new Set(db.siteHosts.map((h) => h.node))].sort().map((n) => {
      const guests = db.siteHosts.filter((h) => h.node === n);
      const mem = guests.reduce((a, h) => a + h.memMax, 0);
      return { value: n, label: n, hint: `${guests.length} guests, ${mem} GB allocated` };
    })
  );

  let name = $state('');
  let kind = $state<Host['kind']>('K8s');
  let node = $state('');
  let persistence = $state('persistent');
  let cores = $state(4);
  let memory = $state(8);
  let disk = $state(64);
  let tags = $state<string[]>([]);
  let window_ = $state('03:15');
  let prepull = $state(true);
  let notes = $state('');
  let submitting = $state(false);
  let serverError = $state<string | null>(null);
  let touched = $state(false);

  $effect(() => {
    if (!node && nodes[0]) node = nodes[0].value;
  });

  const nameError = $derived.by(() => {
    if (serverError) return serverError;
    if (!touched && !name) return undefined;
    if (!name) return 'A name is required';
    if (!/^[a-z0-9]([-a-z0-9]{0,61}[a-z0-9])?$/.test(name)) return 'Lowercase letters, digits and dashes; no dash at either end';
    if (db.hosts.some((h) => h.name === name)) return `${name} already exists on ${db.hosts.find((h) => h.name === name)!.node}`;
    return undefined;
  });
  const valid = $derived(Boolean(name) && !nameError && Boolean(node));

  const tagOptions = $derived(
    [...new Set(db.hosts.flatMap((h) => h.tags))].sort().map((t) => ({ value: t, label: t }))
  );

  const manifest = $derived(
    [
      'apiVersion: kronos.unyct.com/v1',
      'kind: Workload',
      'metadata:',
      `  name: ${name || '<name>'}`,
      `  site: ${db.siteId}`,
      tags.length ? `  labels: { ${tags.map((t) => `${t}: "true"`).join(', ')} }` : null,
      'spec:',
      `  runtime: ${kind}`,
      `  node: ${node}`,
      `  resources: { cpu: ${cores}, memory: ${memory}Gi, disk: ${disk}Gi }`,
      `  storage: ${persistence}`,
      `  prepullImage: ${prepull}`,
      `  maintenanceWindow: "${window_}"`,
      notes ? `  notes: ${JSON.stringify(notes)}` : null
    ]
      .filter((l) => l !== null)
      .join('\n')
  );

  async function deploy(): Promise<void> {
    touched = true;
    if (!valid || submitting) return;
    submitting = true;
    serverError = null;
    try {
      const h = await api.createHost({ site: db.siteId, name, kind, node, cores, memMax: memory, diskMax: disk, tags });
      pushToast({ title: `Deploying ${h.name}`, description: `${h.ip} on ${h.node}`, tone: 'info' });
      await goto(`/compute?host=${h.id}`);
    } catch (err) {
      const e = err as ApiFailure;
      if (e.status === 409 || e.status === 422) serverError = e.message;
      else pushToast({ title: `Deploy failed (${e.status || 'network'})`, description: e.message, tone: 'danger' });
    } finally {
      submitting = false;
    }
  }
</script>

<div class="u-main-col">
  <PageHeader
    title="Deploy"
    description="A new VM, container or Kubernetes workload on {db.siteId}. It starts as soon as it is created."
  />

  <form
    class="dp-grid"
    onsubmit={(e) => {
      e.preventDefault();
      void deploy();
    }}
  >
    <div class="dp-form">
      <Section title="Identity">
        <div class="dp-fields">
          <Input
            label="Name"
            bind:value={name}
            mono
            placeholder="keto-edge-04"
            error={nameError}
            hint={nameError ? undefined : 'Becomes the hostname and DNS label'}
            oninput={() => {
              serverError = null;
              touched = true;
            }}
          />
          <Select label="Runtime" value={kind} onchange={(v) => (kind = v as Host['kind'])} options={[
            { value: 'K8s', label: 'Kubernetes pod' },
            { value: 'VM', label: 'Virtual machine' },
            { value: 'CT', label: 'LXC container' }
          ]} />
          <Select label="Node" bind:value={node} options={nodes} />
          <MultiSelect label="Tags" optional bind:value={tags} options={tagOptions} />
        </div>
      </Section>

      <Section title="Resources">
        <div class="dp-fields">
          <NumberInput label="CPU" bind:value={cores} min={1} max={32} unit="cores" />
          <NumberInput label="Disk" bind:value={disk} min={8} max={2048} step={8} unit="GB" />
          <div class="dp-wide">
            <Slider label="Memory" bind:value={memory} min={1} max={64} step={1} unit="GB" />
          </div>
          <div class="dp-wide">
            <RadioGroup
              label="Storage"
              bind:value={persistence}
              options={[
                { value: 'persistent', label: 'Persistent', description: 'Volumes survive restarts and are backed up nightly' },
                { value: 'ephemeral', label: 'Ephemeral', description: 'Starts clean every time; nothing is backed up' }
              ]}
            />
          </div>
        </div>
      </Section>

      <Section title="Operations">
        <div class="dp-fields">
          <TimePicker label="Maintenance window" bind:value={window_} zone="CET" />
          <div class="dp-wide">
            <Checkbox label="Pull the image before scheduling" description="Faster first start; takes a minute longer to deploy" bind:checked={prepull} />
          </div>
          <div class="dp-wide">
            <Textarea label="Notes" optional bind:value={notes} maxlength={160} />
          </div>
        </div>
      </Section>
    </div>

    <aside class="dp-side">
      <Section title="Manifest">
        <CodeBlock code={manifest} />
      </Section>
      <div class="dp-actions">
        <Button variant="ghost" onclick={() => void goto('/compute')}>Cancel</Button>
        <Button variant="primary" type="submit" shortcut="mod+enter" loading={submitting} disabled={touched && !valid}>
          {submitting ? 'Deploying…' : 'Deploy'}
        </Button>
      </div>
    </aside>
  </form>
</div>

<style>
  .dp-grid {
    display: grid;
    grid-template-columns: minmax(0, 640px) minmax(320px, 1fr);
    gap: var(--space-8);
    padding: var(--space-2) var(--s-gutter, 32px) var(--space-8);
    align-items: start;
  }
  @media (max-width: 1100px) {
    .dp-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .dp-form {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
  }
  .dp-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-4);
  }
  .dp-wide {
    grid-column: 1 / -1;
  }
  .dp-side {
    position: sticky;
    top: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .dp-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
