<script lang="ts">
  import { AccessManager, ApiTokenManager, PermissionMatrix, ResourceAccess, type AccessGrantRow } from '$lib';
  import Case from '../../../../demo/gallery/Case.svelte';
  import Spec from '../../../../demo/gallery/Spec.svelte';
  import { fakeApi, LONG, noop, permissions } from '../../../../demo/gallery/data.js';
  const grants: AccessGrantRow[] = [
    { id: '1', kind: 'user', principalId: 'alex', label: 'Alex Berg', description: 'alex', roleId: 'use', roleLabel: 'May use it', summary: 'May use it' },
    { id: '2', kind: 'group', principalId: 'family', label: 'family', description: '4 members', summary: 'May see it', targets: ['a'] },
    { id: '3', kind: 'group', principalId: 'long', label: LONG, description: LONG, summary: LONG }
  ];
  const presets = [{ id: 'use', label: 'May use it', description: 'Open and close', permissions: ['servers.read'] }, { id: 'own', label: 'Own choice', permissions: [], isCustom: true }];
  const principals = [{ id: 'alex', label: 'Alex Berg', kind: 'user' as const, hint: 'alex' }, { id: 'family', label: 'family', kind: 'group' as const, hint: '4 members' }];
</script>

<Spec name="PermissionMatrix"><Case label="default" w={640}><PermissionMatrix {permissions} selected={['servers.read', 'servers.power', 'files.read']} /></Case><Case label="disabled" w={640}><PermissionMatrix {permissions} selected={['servers.read']} disabled /></Case><Case label="narrow" w={320}><PermissionMatrix {permissions} selected={['files.write']} /></Case></Spec>
<Spec name="ResourceAccess">
  <Case label="default" full><ResourceAccess title="Access" description="Who may use it" {grants} {principals} rolePresets={presets} {permissions} targets={[{ key: 'a', label: 'gitlab' }, { key: 'b', label: 'jellyfin' }]} extraFlags={[{ key: 'sudo', label: 'May become root' }]} onsave={noop} onremove={noop} /></Case>
  <Case label="read-only" full><ResourceAccess title="Access" {grants} canManage={false} onsave={noop} onremove={noop} /></Case>
  <Case label="empty" w={460}><ResourceAccess title="Access" grants={[]} onsave={noop} onremove={noop} /></Case><Case label="loading" w={460}><ResourceAccess title="Access" grants={[]} loading onsave={noop} onremove={noop} /></Case>
</Spec>
<Spec name="AccessManager">{#each ['full', 'empty', 'slow', 'broken'] as const as kind (kind)}<Case label={kind} full><AccessManager api={fakeApi(kind)} title="Groups" /></Case>{/each}<Case label="read-only" full><AccessManager api={fakeApi()} canManage={false} /></Case></Spec>
<Spec name="ApiTokenManager">{#each ['full', 'empty', 'slow', 'broken'] as const as kind (kind)}<Case label={kind} full><ApiTokenManager api={fakeApi(kind)} userPermissions={permissions.map((p) => p.key)} /></Case>{/each}</Spec>
