<script lang="ts">
  /*
   * Permissions the way people think about them: per area (servers, console, files …) one choice,
   * None · View · Use · Manage, and a sentence saying what that allows. "Fine-tune" opens the
   * single permissions as plain checkboxes for the rare mixed case; the technical key is only a
   * quiet hint there. Same data in and out as before: a list of permission keys.
   */
  import { slide } from 'svelte/transition';
  import type { AccessLevel, PermissionDef } from '../platform/rbac.js';
  import Checkbox from './Checkbox.svelte';
  import Icon from './Icon.svelte';

  interface Props {
    permissions: PermissionDef[];
    selected?: string[];
    disabled?: boolean;
    onchange?: (next: string[]) => void;
    class?: string;
  }

  let { permissions, selected = $bindable([]), disabled = false, onchange, class: className = '' }: Props = $props();

  const RANK: Record<AccessLevel, number> = { read: 1, write: 2, manage: 3 };
  const LEVEL_NAME: Record<AccessLevel, string> = { read: 'View', write: 'Use', manage: 'Manage' };
  type Choice = 'none' | AccessLevel;

  const selectedSet = $derived(new Set(selected));
  const grouped = $derived.by(() => {
    const map = new Map<string, PermissionDef[]>();
    for (const perm of permissions) map.set(perm.domain, [...(map.get(perm.domain) ?? []), perm]);
    return Array.from(map.entries()).map(([domain, items]) => ({
      domain,
      items: [...items].sort((a, b) => RANK[a.access] - RANK[b.access]),
      levels: (['read', 'write', 'manage'] as AccessLevel[]).filter((l) => items.some((i) => i.access === l))
    }));
  });

  const upTo = (items: PermissionDef[], l: AccessLevel) => items.filter((i) => RANK[i.access] <= RANK[l]);

  /** The level that matches exactly what is ticked, or 'custom'. */
  function current(items: PermissionDef[], levels: AccessLevel[]): Choice | 'custom' {
    const on = items.filter((i) => selectedSet.has(i.key));
    if (!on.length) return 'none';
    for (const l of levels) {
      const want = upTo(items, l);
      if (want.length === on.length && want.every((w) => selectedSet.has(w.key))) return l;
    }
    return 'custom';
  }

  function sentence(items: PermissionDef[], c: Choice | 'custom'): string {
    if (c === 'none') return 'No access.';
    const on = items.filter((i) => selectedSet.has(i.key)).map((i) => i.label.toLowerCase());
    const list = on.length > 2 ? `${on.slice(0, 2).join(', ')} and ${on.length - 2} more` : on.join(' and ');
    return `Can ${list}.`.replace(/^Can can /i, 'Can ');
  }

  function commit(next: Set<string>): void {
    const arr = Array.from(next).sort();
    selected = arr;
    onchange?.(arr);
  }
  function choose(items: PermissionDef[], c: Choice): void {
    if (disabled) return;
    const next = new Set(selected);
    for (const i of items) next.delete(i.key);
    if (c !== 'none') for (const i of upTo(items, c)) next.add(i.key);
    commit(next);
  }
  function toggleOne(key: string, on: boolean): void {
    if (disabled) return;
    const next = new Set(selected);
    if (on) next.add(key);
    else next.delete(key);
    commit(next);
  }

  let open = $state<Record<string, boolean>>({});

  /** Measure the active button inside a permission segment so the thumb always centers over it. */
  function trackThumb(node: HTMLElement, initialChoice: string) {
    let choice = initialChoice;
    let ready = false;

    const measure = () => {
      const btn = node.querySelector<HTMLButtonElement>(`[data-choice="${CSS.escape(choice)}"]`);
      if (!btn) {
        node.removeAttribute('data-thumb-ready');
        return;
      }
      const nextX = `${btn.offsetLeft}px`;
      const nextW = `${btn.offsetWidth}px`;
      if (node.style.getPropertyValue('--thumb-x') !== nextX || node.style.getPropertyValue('--thumb-w') !== nextW) {
        node.style.setProperty('--thumb-x', nextX);
        node.style.setProperty('--thumb-w', nextW);
      }
      if (!ready) {
        ready = true;
        node.setAttribute('data-thumb-ready', '');
        requestAnimationFrame(() => node.setAttribute('data-thumb-moved', ''));
      }
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(node);
    measure();

    return {
      update(nextChoice: string) {
        if (nextChoice !== choice) {
          choice = nextChoice;
          measure();
        }
      },
      destroy() {
        ro?.disconnect();
      }
    };
  }
</script>

<div class={['u-perm-matrix', className].filter(Boolean).join(' ')}>
  {#each grouped as g (g.domain)}
    {@const c = current(g.items, g.levels)}
    <section class="u-perm-area" class:is-on={c !== 'none'}>
      <div class="u-perm-area-row">
        <div class="u-perm-area-text">
          <h3>{g.domain}</h3>
          <p>{sentence(g.items, c)}{#if c === 'custom'}<span class="u-perm-custom">Mixed</span>{/if}</p>
        </div>
        <div
          class="u-seg u-perm-seg"
          class:has-thumb={['none', ...g.levels].includes(c)}
          role="radiogroup"
          aria-label="{g.domain} access"
          use:trackThumb={c}
        >
          <span class="u-perm-thumb" aria-hidden="true"></span>
          {#each ['none', ...g.levels] as l (l)}
            <button
              type="button"
              role="radio"
              data-choice={l}
              class="u-seg-item"
              class:is-on={c === l}
              aria-checked={c === l}
              {disabled}
              onclick={() => choose(g.items, l as Choice)}
            >{l === 'none' ? 'None' : LEVEL_NAME[l as AccessLevel]}</button>
          {/each}
        </div>
      </div>
      <button type="button" class="u-perm-more" aria-expanded={open[g.domain] ?? false} onclick={() => (open[g.domain] = !open[g.domain])}>
        <Icon name="chevron-right" size={12} />{g.items.filter((i) => selectedSet.has(i.key)).length} of {g.items.length} permissions
      </button>
      {#if open[g.domain] || c === 'custom'}
        <div class="u-perm-list" transition:slide={{ duration: 180 }}>
          {#each g.items as perm (perm.key)}
            <Checkbox
              checked={selectedSet.has(perm.key)}
              {disabled}
              label={perm.label}
              description={`${perm.description}${perm.description ? ' · ' : ''}${perm.key}`}
              onchange={(v) => toggleOne(perm.key, v)}
            />
          {/each}
        </div>
      {/if}
    </section>
  {/each}
</div>
