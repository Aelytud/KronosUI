<script lang="ts">
  import { getDataSource, setDataSource } from '../dev/mock.js';

  /**
   * TEMPORARY dev banner: shows whether the app runs on mock data or the live API and
   * switches between them. Remove together with the mock layer before release.
   */
  interface Props {
    /** Where the live API is expected, shown as a hint. */
    liveHint?: string;
  }
  let { liveHint = '/api/v1 → 127.0.0.1:8080' }: Props = $props();
  const source = getDataSource();
</script>

<div class={['u-dsb', source === 'mock' ? 'is-mock' : 'is-live'].join(' ')} role="status" data-nav="off">
  <span class="u-dsb-dot" aria-hidden="true"></span>
  {#if source === 'mock'}
    <span title="Nothing here talks to a server; changes are lost on reload."><strong>Mock data</strong></span>
    <button type="button" class="u-dsb-btn" onclick={() => setDataSource('live')}>Use live API</button>
  {:else}
    <span title={liveHint}><strong>Live API</strong></span>
    <button type="button" class="u-dsb-btn" onclick={() => setDataSource('mock')}>Use mock data</button>
  {/if}
</div>
