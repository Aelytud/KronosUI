import type { ApiClient, ComboOption, MenuItem, NotificationItem, PermissionDef, SelectOption } from '$lib';

export const LONG = 'A name so long that no reasonable box has room for all of it, not even on a wide screen';
export const noop = (): void => {};

export const few: SelectOption[] = [
  { value: 'pve-01', label: 'pve-01', hint: '10.0.10.11' },
  { value: 'pve-02', label: 'pve-02', hint: '10.0.10.12' },
  { value: 'pve-03', label: 'pve-03', hint: 'offline', disabled: true },
  { value: 'long', label: LONG, hint: 'eu-central' }
];
export const many: SelectOption[] = Array.from({ length: 60 }, (_, i) => ({ value: `n${i}`, label: `Machine ${i + 1}`, hint: `10.0.10.${i + 1}` }));
export const combo: ComboOption[] = [
  { value: 'light.kitchen', label: 'Kitchen ceiling', hint: 'light.kitchen', group: 'Lights' },
  { value: 'light.hall', label: 'Hallway', hint: 'light.hall', group: 'Lights' },
  { value: 'sensor.long', label: LONG, hint: 'sensor.a_very_long_identifier_that_does_not_end', group: 'Sensors' },
  { value: 'switch.coffee', label: 'Coffee machine', hint: 'switch.coffee', group: 'Switches', disabled: true }
];
export const people: ComboOption[] = [
  { value: 'alex', label: 'Alex Berg', hint: 'alex', person: { kind: 'user' } },
  { value: 'sam', label: 'Sam Roth', hint: 'sam, cannot open this app yet', person: { kind: 'user' } },
  { value: 'family', label: 'family', hint: '4 members', person: { kind: 'group' } }
];
export const menu: MenuItem[] = [
  { heading: 'Machine' },
  { label: 'Open', shortcut: 'enter' },
  { label: 'Rename', hint: 'gitlab' },
  { label: 'Start with the host', checked: true },
  { label: 'Move to another host', disabled: true },
  { separator: true },
  { label: 'Delete', danger: true }
];
export const longMenu: MenuItem[] = Array.from({ length: 40 }, (_, i) => ({ label: `Entry ${i + 1}` }));

const now = Date.now();
export const notifications: NotificationItem[] = [
  { id: '1', title: 'Backup failed on pve-02', detail: 'No space left on the target', status: 'Firing', tone: 'danger', time: now - 60_000 * 4 },
  { id: '2', title: 'Certificate renewed', detail: 'home.example.org', tone: 'success', time: now - 3_600_000 * 3 },
  { id: '3', title: LONG, detail: LONG, tone: 'warning', time: now - 3_600_000 * 5, read: true },
  { id: '4', title: 'New sign-in', detail: 'Firefox on Linux', time: now - 86_400_000, read: true },
  ...Array.from({ length: 12 }, (_, i) => ({ id: `o${i}`, title: `Update ${i + 1} installed`, time: now - 86_400_000 * (2 + i), read: true }))
];

export const wave = (n: number, base: number, amp: number, seed = 1): number[] =>
  Array.from({ length: n }, (_, i) => Math.max(0, Math.round((base + Math.sin((i + seed) / 4) * amp + Math.sin((i * seed) / 1.7) * amp * 0.35) * 10) / 10));
export const hours = (n: number): string[] => Array.from({ length: n }, (_, i) => `${String(i % 24).padStart(2, '0')}:00`);

export const permissions: PermissionDef[] = [
  { key: 'servers.read', domain: 'Servers', label: 'See servers', description: 'List and open servers', access: 'read' },
  { key: 'servers.power', domain: 'Servers', label: 'Start and stop', description: 'Turn servers on and off', access: 'write' },
  { key: 'servers.manage', domain: 'Servers', label: 'Create and delete', description: 'Everything about servers', access: 'manage' },
  { key: 'files.read', domain: 'Files', label: 'Read files', description: 'Open and download files', access: 'read' },
  { key: 'files.write', domain: 'Files', label: 'Change files', description: 'Edit, upload and delete files', access: 'write' },
  { key: 'access.manage', domain: 'Access', label: 'Manage access', description: LONG, access: 'manage' }
];

const iso = (days: number): string => new Date(now + days * 86_400_000).toISOString();
const ANSWERS: Record<string, unknown> = {
  '/rbac/permissions': { permissions: permissions, groupPrefix: 'app-' },
  '/rbac/groups': {
    groupPrefix: 'app-',
    adminGroups: ['admins'],
    groups: [
      { name: 'app-operators', description: 'Runs the servers', permissions: ['servers.read', 'servers.power'], builtin: true, autoDiscovered: false, updatedAt: iso(-3) },
      { name: 'app-family', description: null, permissions: ['servers.read'], builtin: false, autoDiscovered: true, updatedAt: iso(-30) },
      { name: 'app-a-group-with-a-very-long-name-that-somebody-really-made', description: LONG, permissions: [], builtin: false, autoDiscovered: false, updatedAt: iso(-90) }
    ]
  },
  '/rbac/directory': {
    available: true,
    groups: ['app-operators', 'app-family'],
    users: [
      { uid: '1', username: 'alex', name: 'Alex Berg', email: '', groups: ['app-operators'], access: true },
      { uid: '2', username: 'sam', name: 'Sam Roth', email: '', groups: ['app-family'], access: false }
    ]
  },
  '/tokens': {
    tokens: [
      { id: 't1', subject: '1', username: 'alex', displayName: 'Alex Berg', groups: [], name: 'Backup script', tokenPrefix: 'krn_8f2a', scopes: ['servers.read'], expiresAt: iso(20), lastUsedAt: iso(-0.1), createdAt: iso(-40) },
      { id: 't2', subject: '1', username: 'alex', displayName: 'Alex Berg', groups: [], name: LONG, tokenPrefix: 'krn_19bc', scopes: null, expiresAt: null, lastUsedAt: null, createdAt: iso(-2) },
      { id: 't3', subject: '2', username: 'sam', displayName: null, groups: [], name: 'Old laptop', tokenPrefix: 'krn_77aa', scopes: ['files.read'], expiresAt: iso(-4), lastUsedAt: iso(-9), createdAt: iso(-200) }
    ]
  }
};

/** Answers from memory. `empty` has nothing, `slow` never answers, `broken` fails. */
export function fakeApi(kind: 'full' | 'empty' | 'slow' | 'broken' = 'full'): ApiClient {
  const get = async <T,>(path: string): Promise<T> => {
    if (kind === 'slow') return new Promise<T>(() => {});
    if (kind === 'broken') throw new Error('The server did not answer.');
    const full = ANSWERS[path];
    if (kind === 'empty' && path === '/tokens') return { tokens: [] } as T;
    if (kind === 'empty' && path === '/rbac/groups') return { groups: [], groupPrefix: 'app-', adminGroups: [] } as T;
    return structuredClone(full) as T;
  };
  const change = async <T,>(): Promise<T> => ({ token: 'krn_8f2a_not_a_real_token', record: {} }) as T;
  return { get, post: change, put: change, patch: change, delete: change, request: (_m: string, p: string) => get(p), url: (p: string) => p } as unknown as ApiClient;
}
