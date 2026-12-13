import type { ApiClient } from './api.js';

export interface ApiTokenRecord {
  id: string;
  subject: string;
  username: string;
  displayName?: string | null;
  groups: string[];
  name: string;
  tokenPrefix: string;
  scopes?: string[] | null;
  expiresAt?: string | null;
  lastUsedAt?: string | null;
  createdAt: string;
}

export interface CreateApiTokenPayload {
  name: string;
  scopes?: string[] | null;
  expiresInDays?: number | null;
}

export interface CreateApiTokenResponse {
  token: string;
  record: ApiTokenRecord;
}

export interface TokensListResponse {
  tokens: ApiTokenRecord[];
}

export interface TokensApi {
  list: () => Promise<TokensListResponse>;
  create: (payload: CreateApiTokenPayload) => Promise<CreateApiTokenResponse>;
  revoke: (id: string) => Promise<void>;
}

export function createTokensApi(api: ApiClient): TokensApi {
  return {
    list: () => api.get<TokensListResponse>('/tokens'),
    create: (payload) => api.post<CreateApiTokenResponse>('/tokens', payload),
    revoke: (id) => api.delete<void>(`/tokens/${encodeURIComponent(id)}`)
  };
}
