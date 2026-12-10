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

export interface UpsertGroupPayload {
  description?: string | null;
  permissions: string[];
}

export interface RbacApi {
  listPermissions: () => Promise<RbacPermissionsResponse>;
  listGroups: () => Promise<RbacGroupsResponse>;
  upsertGroup: (name: string, payload: UpsertGroupPayload) => Promise<PermissionGroup>;
  deleteGroup: (name: string) => Promise<{ deleted: boolean }>;
}

export function createRbacApi(api: ApiClient): RbacApi {
  return {
    listPermissions: () => api.get<RbacPermissionsResponse>('/rbac/permissions'),
    listGroups: () => api.get<RbacGroupsResponse>('/rbac/groups'),
    upsertGroup: (name, payload) =>
      api.put<PermissionGroup>(`/rbac/groups/${encodeURIComponent(name)}`, payload),
    deleteGroup: (name) => api.delete<{ deleted: boolean }>(`/rbac/groups/${encodeURIComponent(name)}`)
  };
}
