<script lang="ts">
  import type { RailIconName } from '../platform/types.js';

  interface Props {
    name: RailIconName;
    class?: string;
  }

  let { name, class: className = '' }: Props = $props();

  const PATHS: Record<RailIconName, string[]> = {
    search: ['M11 11l3 3', 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10z'],
    plus: ['M8 3v10', 'M3 8h10'],
    chevron: ['M6 4l4 4-4 4'],
    'chevron-down': ['M4 6l4 4 4-4'],
    'chevrons-up-down': ['M5 6l3-3 3 3', 'M5 10l3 3 3-3'],
    copy: ['M5.5 5.5h8v8h-8z', 'M10.5 5.5v-3h-8v8h3'],
    check: ['M3 8.5l3 3 7-7'],
    x: ['M4 4l8 8', 'M12 4l-8 8'],
    more: [
      'M2.6 8a.9 .9 0 1 0 1.8 0a.9 .9 0 1 0 -1.8 0',
      'M7.1 8a.9 .9 0 1 0 1.8 0a.9 .9 0 1 0 -1.8 0',
      'M11.6 8a.9 .9 0 1 0 1.8 0a.9 .9 0 1 0 -1.8 0'
    ],
    terminal: ['M1.5 2.5h13v11h-13z', 'M4 6l2 2-2 2', 'M8 10h4'],
    external: ['M9 2.5h4.5V7', 'M13.5 2.5L7 9', 'M11.5 9.5v4h-9v-9h4'],
    refresh: ['M13.5 8a5.5 5.5 0 1 1-1.6-3.9', 'M13.5 2.5v3h-3'],
    trash: ['M2.5 4.5h11', 'M6 4.5v-2h4v2', 'M4 4.5l.8 9h6.4l.8-9'],
    power: ['M8 2v5', 'M4.8 4.2a5.2 5.2 0 1 0 6.4 0'],
    filter: ['M2.5 3.5h11l-4 4.8v4.2l-3-1.5V8.3z'],
    home: ['M2.5 7.5L8 2.5l5.5 5v6h-4v-3.5h-3v3.5h-4z'],
    server: ['M2.5 3h11v4h-11z', 'M2.5 9h11v4h-11z', 'M4.5 5h.5', 'M4.5 11h.5'],
    box: ['M8 2L13.5 5v6L8 14l-5.5-3V5z', 'M2.5 5L8 8l5.5-3', 'M8 8v6'],
    network: ['M8 2.5v3', 'M3.5 10.5v-2h9v2', 'M2 10.5h3v3H2z', 'M6.5 10.5h3v3h-3z', 'M11 10.5h3v3h-3z'],
    database: ['M3 4.5c0-1.1 2.2-2 5-2s5 .9 5 2-2.2 2-5 2-5-.9-5-2z', 'M3 4.5v7c0 1.1 2.2 2 5 2s5-.9 5-2v-7', 'M3 8c0 1.1 2.2 2 5 2s5-.9 5-2'],
    activity: ['M1.5 8h3l2-4.5 3 9 2-4.5h3'],
    chart: ['M2.5 13.5h11', 'M4.5 11V7', 'M8 11V4.5', 'M11.5 11V8.5'],
    shield: ['M8 2L13 4v4c0 3.2-2.1 5.2-5 6-2.9-.8-5-2.8-5-6V4z'],
    settings: ['M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', 'M8 2v1.5', 'M8 12.5V14', 'M2 8h1.5', 'M12.5 8H14', 'M3.8 3.8l1.1 1.1', 'M11.1 11.1l1.1 1.1', 'M12.2 3.8l-1.1 1.1', 'M4.9 11.1l-1.1 1.1'],
    folder: ['M2 4.5h4.5l1.5 1.5h6v7.5H2z'],
    book: ['M2.5 3.5h4.5c.6 0 1 .4 1 1v8c0-.6-.4-1-1-1H2.5z', 'M13.5 3.5H9c-.6 0-1 .4-1 1v8c0-.6.4-1 1-1h4.5z']
  };

  const paths = $derived(PATHS[name] ?? PATHS.box);
</script>

<svg
  class={['u-icon', `u-i-${name}`, className].filter(Boolean).join(' ')}
  viewBox="0 0 16 16"
  aria-hidden="true"
>
  {#each paths as d}
    <path {d} />
  {/each}
</svg>
