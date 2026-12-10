<script lang="ts">
  import type { AccessLevel, PermissionDef } from '../platform/rbac.js';
  import type { Tone } from '../platform/types.js';
  import Badge from './Badge.svelte';
  import Button from './Button.svelte';
  import Checkbox from './Checkbox.svelte';

  interface Props {
    permissions: PermissionDef[];
    selected?: string[];
    disabled?: boolean;
    onchange?: (next: string[]) => void;
    class?: string;
  }

  let {
    permissions,
    selected = $bindable([]),
    disabled = false,
    onchange,
    class: className = ''
  }: Props = $props();

  const selectedSet = $derived(new Set(selected));

  const grouped = $derived.by(() => {
    const map = new Map<string, PermissionDef[]>();
    for (const perm of permissions) {
      const list = map.get(perm.domain) ?? [];
      list.push(perm);
      map.set(perm.domain, list);
    }
    return Array.from(map.entries()).map(([domain, items]) => ({ domain, items }));
  });

  function accessTone(level: AccessLevel): Tone | 'neutral' {
    if (level === 'manage') return 'warning';
    if (level === 'write') return 'info';
    return 'neutral';
  }

  function accessLabel(level: AccessLevel): string {
    if (level === 'manage') return 'Manage';
    if (level === 'write') return 'Write';
    return 'Read';
  }

  function setKeys(next: Set<string>): void {
    const arr = Array.from(next).sort();
    selected = arr;
    onchange?.(arr);
  }

  function toggleOne(key: string, checked: boolean): void {
    if (disabled) return;
    const next = new Set(selected);
    if (checked) next.add(key);
    else next.delete(key);
    setKeys(next);
  }

  function toggleDomain(items: PermissionDef[], enable: boolean): void {
    if (disabled) return;
    const next = new Set(selected);
    for (const item of items) {
      if (enable) next.add(item.key);
      else next.delete(item.key);
    }
    setKeys(next);
  }
</script>

<div class={['u-perm-matrix', className].filter(Boolean).join(' ')}>
  {#each grouped as group (group.domain)}
    {@const activeCount = group.items.filter((i) => selectedSet.has(i.key)).length}
    {@const allSelected = activeCount === group.items.length}
    <section class="u-perm-domain">
      <header class="u-perm-domain-head">
        <div class="u-perm-domain-title">
          <h3>{group.domain}</h3>
          <span class="u-count">{activeCount}/{group.items.length}</span>
        </div>
        {#if !disabled}
          <div class="u-perm-domain-actions">
            <Button
              size="sm"
              variant="ghost"
              disabled={allSelected}
              onclick={() => toggleDomain(group.items, true)}
            >
              Select all
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={activeCount === 0}
              onclick={() => toggleDomain(group.items, false)}
            >
              Clear
            </Button>
          </div>
        {/if}
      </header>
      <div class="u-perm-list">
        {#each group.items as perm (perm.key)}
          {@const checked = selectedSet.has(perm.key)}
          <div class={['u-perm-row', checked ? 'is-on' : ''].filter(Boolean).join(' ')}>
            <Checkbox
              {checked}
              {disabled}
              label={perm.label}
              description={perm.description}
              onchange={(val) => toggleOne(perm.key, val)}
            />
            <div class="u-perm-meta">
              <Badge tone={accessTone(perm.access)}>{accessLabel(perm.access)}</Badge>
              <code class="u-perm-key">{perm.key}</code>
            </div>
          </div>
        {/each}
      </div>
    </section>
  {/each}
</div>
