/*
 * Session state backed by the standard Kronos auth endpoints (`/api/v1/auth/*`, kronos-auth).
 */

import { ApiError, type ApiClient } from './api.js';
import type { AelytudPrincipal } from './types.js';

export type AuthMethod = 'oidc' | 'forward_auth' | 'local' | 'api_token' | 'dev';

/** The authenticated user (`GET /api/v1/auth/me`). */
export interface Principal {
  subject: string;
  username: string;
  displayName: string | null;
  email: string | null;
  groups: string[];
  roles: string[];
  permissions?: string[];
  method: AuthMethod;
}

/** One login option (`GET /api/v1/auth/config`). */
export type LoginMethod =
  | { kind: 'oidc'; displayName: string; loginUrl: string }
  | { kind: 'local' }
  | { kind: 'forward_auth' }
  | { kind: 'dev' };

export interface AuthConfigInfo {
  methods: LoginMethod[];
}

export class Session {
  user = $state<Principal | null>(null);
  loaded = $state(false);
  methods = $state<LoginMethod[]>([]);

  readonly #api: ApiClient;

  constructor(api: ApiClient) {
    this.#api = api;
  }

  get authenticated(): boolean {
    return this.user !== null;
  }

  /** Display name for the shell (`displayName`, falling back to `username`). */
  get name(): string {
    return this.user?.displayName || this.user?.username || '';
  }

  hasRole(role: string): boolean {
    return this.user?.roles.includes(role) ?? false;
  }

  can(permission: string): boolean {
    const perms = this.user?.permissions;
    if (!perms) return this.hasRole('admin');
    return perms.includes('*') || perms.includes(permission);
  }

  canAny(...permissions: string[]): boolean {
    return permissions.some((p) => this.can(p));
  }

  get isAdmin(): boolean {
    return this.hasRole('admin') || this.can('*') || this.can('rbac.manage');
  }

  get canViewAccess(): boolean {
    return this.isAdmin || this.can('rbac.read') || this.can('rbac.manage');
  }

  get canManageAccess(): boolean {
    return this.isAdmin || this.can('rbac.manage');
  }

  /** The user in the shape `KronosShell` expects (`principal={session.shellPrincipal}`). */
  get shellPrincipal(): AelytudPrincipal | null {
    const u = this.user;
    if (!u) return null;
    return {
      uid: u.subject,
      username: u.username,
      displayName: u.displayName ?? undefined,
      email: u.email ?? undefined,
      groups: u.groups,
      isAdmin: this.isAdmin
    };
  }

  /** Loads the current user; resolves to `null` when anonymous (does not redirect). */
  async load(): Promise<Principal | null> {
    try {
      this.user = await this.#api.request<Principal>('GET', '/api/v1/auth/me');
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 401) throw err;
      this.user = null;
    } finally {
      this.loaded = true;
    }
    return this.user;
  }

  async loadMethods(): Promise<LoginMethod[]> {
    const info = await this.#api.get<AuthConfigInfo>('/api/v1/auth/config');
    this.methods = info.methods;
    return info.methods;
  }

  /** Local username/password login. Throws `ApiError` (`invalid_credentials`, `rate_limited`). */
  async login(username: string, password: string): Promise<Principal> {
    this.user = await this.#api.post<Principal>('/api/v1/auth/login', { username, password });
    return this.user;
  }

  /** Browser navigation to the OIDC provider. */
  loginWithOidc(method: Extract<LoginMethod, { kind: 'oidc' }>, returnTo = '/'): void {
    window.location.assign(`${method.loginUrl}?return_to=${encodeURIComponent(returnTo)}`);
  }

  /** Ends the session and follows the IdP / outpost sign-out URL when there is one. */
  async logout(): Promise<void> {
    const res = await this.#api.post<{ redirectUrl: string | null }>('/api/v1/auth/logout');
    this.user = null;
    window.location.assign(res?.redirectUrl || '/login');
  }
}

/** Creates the app-wide session (usually exported from `src/lib/state/session.svelte.ts`). */
export function createSession(api: ApiClient): Session {
  return new Session(api);
}
