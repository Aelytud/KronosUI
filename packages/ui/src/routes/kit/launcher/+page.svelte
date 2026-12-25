<script lang="ts">
  import { AppTile, AsciiLayer, Button, LauncherFrame } from '$lib';
  import { menu, noop } from '../../../demo/gallery/data.js';
  let backdrop = $state(false);
</script>

{#snippet picture()}<AsciiLayer variant="grain" strength={0.6} />{/snippet}
<LauncherFrame name="Kronos" logo="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Crect width=%2732%27 height=%2732%27 rx=%278%27 fill=%27%23f6821f%27/%3E%3C/svg%3E" sub="example.org" principal={{ username: 'alex', displayName: 'Alex Berg' }} accountItems={menu} backdrop={backdrop ? picture : undefined}>
  {#snippet actions()}<Button size="sm" onclick={() => (backdrop = !backdrop)}>{backdrop ? 'Without picture' : 'With picture'}</Button>{/snippet}
  <div class="apps">{#each ['GitLab', 'Jellyfin', 'Vaultwarden', 'Grafana', 'Nextcloud'] as name (name)}<AppTile {name} description="Opens in a new tab" onclick={noop} />{/each}</div>
</LauncherFrame>

<style>
  .apps { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: var(--space-4); padding: var(--space-6); }
</style>
