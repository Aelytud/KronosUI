import type { ComboOption } from '../components/Combobox.svelte';
import type { ApiClient } from './api.js';

export type AccessLevel = 'read' | 'write' | 'manage';

export interface PermissionDef {
  key: string;
  domain: string;
  label: string;
  description: string;
  access: AccessLevel;
}

export interface PermissionGroup {
  name: string;
  description: string | null;
  permissions: string[];
  builtin: boolean;
  autoDiscovered: boolean;
  updatedAt: string;
}

export interface RbacPermissionsResponse {
  permissions: PermissionDef[];
  groupPrefix: string;
}

export interface RbacGroupsResponse {
  groups: PermissionGroup[];
  groupPrefix: string;
  adminGroups: string[];
}

/** A person at the identity provider. */
export interface DirectoryUser {
  uid: string;
  username: string;
  name: string;
  email: string;
  groups: string[];
  /** May open this app; false for people no access group covers. */
  access: boolean;
}

export interface RbacDirectoryResponse {
  /** False when the app has no directory or it never answered. */
  available: boolean;
  users: DirectoryUser[];
  groups: string[];
}

export interface UpsertGroupPayload {
  description?: string | null;
  permissions: string[];
}

export interface RbacApi {
  listPermissions: () => Promise<RbacPermissionsResponse>;
  listGroups: () => Promise<RbacGroupsResponse>;
  /** Everyone and every group at the identity provider, read live. */
  directory: () => Promise<RbacDirectoryResponse>;
  upsertGroup: (name: string, payload: UpsertGroupPayload) => Promise<PermissionGroup>;
  deleteGroup: (name: string) => Promise<{ deleted: boolean }>;
}

export function createRbacApi(api: ApiClient): RbacApi {
  return {
    listPermissions: () => api.get<RbacPermissionsResponse>('/rbac/permissions'),
    listGroups: () => api.get<RbacGroupsResponse>('/rbac/groups'),
    directory: () => api.get<RbacDirectoryResponse>('/rbac/directory'),
    upsertGroup: (name, payload) =>
      api.put<PermissionGroup>(`/rbac/groups/${encodeURIComponent(name)}`, payload),
    deleteGroup: (name) => api.delete<{ deleted: boolean }>(`/rbac/groups/${encodeURIComponent(name)}`)
  };
}

/** People of the directory as choices for Combobox and PeoplePicker, by username. */
export function userOptions(users: DirectoryUser[], appName = 'this app'): ComboOption[] {
  return users.map((u) => ({
    value: u.username,
    label: u.name || u.username,
    hint: u.access ? u.username : `${u.username}, cannot open ${appName} yet`,
    person: { kind: 'user', email: u.email || undefined }
  }));
}

/** Groups of the directory as choices, with their number of members. */
export function groupOptions(directory: Pick<RbacDirectoryResponse, 'users' | 'groups'>): ComboOption[] {
  return directory.groups.map((g) => {
    const n = directory.users.filter((u) => u.groups.includes(g)).length;
    return { value: g, label: g, hint: n === 1 ? '1 member' : `${n} members`, person: { kind: 'group' } };
  });
}
