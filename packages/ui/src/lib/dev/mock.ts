/**
 * Mock backend for local UI work and demos: an in-browser `fetch` that answers the app's
 * API routes from handlers, so screens can be built and reviewed without the Rust server.
 *
 *   const api = createApiClient({ fetch: isMockData() ? createMockFetch(routes) : undefined });
 *
 * Route keys are "METHOD /path/:param" relative to /api/v1. Handlers return the JSON body,
 * or throw `mockError(status, detail)`. Auth routes answer as a signed-in admin unless
 * overridden. TEMPORARY: switched by DataSourceBanner; remove both before release.
 */

export interface MockRequest {
  method: string;
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
}

export type MockHandler = (req: MockRequest) => unknown | Promise<unknown>;

export class MockHttpError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
    readonly errors: { field: string; message: string }[] = []
  ) {
    super(detail);
  }
}

export function mockError(status: number, detail: string, errors: { field: string; message: string }[] = []): never {
  throw new MockHttpError(status, detail, errors);
}

const STORAGE_KEY = 'kronos:data-source';
export type DataSource = 'mock' | 'live';

/** Which data the app should use. Defaults to mock data on localhost dev servers. */
export function getDataSource(): DataSource {
  if (typeof localStorage === 'undefined') return 'live';
  const v = localStorage.getItem(STORAGE_KEY);
  if (v === 'mock' || v === 'live') return v;
  return 'mock';
}

export function isMockData(): boolean {
  return getDataSource() === 'mock';
}

/** Switches the data source and reloads, so every store starts clean. */
export function setDataSource(next: DataSource): void {
  localStorage.setItem(STORAGE_KEY, next);
  location.reload();
}

export const MOCK_PRINCIPAL = {
  subject: 'mock-admin',
  username: 'elia',
  displayName: 'Elia',
  email: null,
  groups: ['grp-admins'],
  roles: ['admin'],
  permissions: ['*'],
  method: 'dev'
};

const AUTH_ROUTES: Record<string, MockHandler> = {
  'GET /auth/me': () => MOCK_PRINCIPAL,
  'GET /auth/config': () => ({ methods: [{ kind: 'dev' }] }),
  'POST /auth/login': () => MOCK_PRINCIPAL,
  'POST /auth/logout': () => ({ redirectUrl: null })
};

interface Compiled {
  method: string;
  re: RegExp;
  names: string[];
  handler: MockHandler;
}

function compile(routes: Record<string, MockHandler>): Compiled[] {
  return Object.entries(routes).map(([key, handler]) => {
    const [method = 'GET', pattern = '/'] = key.split(' ');
    const names: string[] = [];
    const re = new RegExp(
      `^${pattern.replace(/\/:([A-Za-z_]+)(\*)?/g, (_, n: string, star?: string) => {
        names.push(n);
        return star ? '/(.+)' : '/([^/]+)';
      })}/?$`
    );
    return { method: method.toUpperCase(), re, names, handler };
  });
}

function json(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' }
  });
}

export interface MockFetchOptions {
  /** Simulated network latency in ms (default 120–320). */
  latency?: number | [number, number];
  /** API prefix to strip (default /api/v1). */
  base?: string;
}

export function createMockFetch(routes: Record<string, MockHandler>, opts: MockFetchOptions = {}): typeof fetch {
  const table = compile({ ...AUTH_ROUTES, ...routes });
  const base = opts.base ?? '/api/v1';
  const [lo, hi] = Array.isArray(opts.latency) ? opts.latency : [opts.latency ?? 120, opts.latency ?? 320];

  return async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.origin);
    const method = (init?.method ?? 'GET').toUpperCase();
    const path = url.pathname.startsWith(base) ? url.pathname.slice(base.length) || '/' : url.pathname;
    await new Promise((r) => setTimeout(r, lo + Math.random() * (hi - lo)));

    let body: unknown;
    if (typeof init?.body === 'string') {
      try {
        body = JSON.parse(init.body);
      } catch {
        body = init.body;
      }
    } else body = init?.body;

    for (const route of table) {
      if (route.method !== method) continue;
      const m = route.re.exec(path);
      if (!m) continue;
      const params: Record<string, string> = {};
      route.names.forEach((n, i) => (params[n] = decodeURIComponent(m[i + 1] ?? '')));
      try {
        const out = await route.handler({ method, path, params, query: url.searchParams, body });
        return out === undefined ? new Response(null, { status: 204 }) : json(200, out);
      } catch (err) {
        if (err instanceof MockHttpError) {
          return json(err.status, { type: 'about:blank', title: err.detail, status: err.status, code: 'mock_error', detail: err.detail, errors: err.errors });
        }
        console.error('[mock]', method, path, err);
        return json(500, { status: 500, code: 'mock_crash', detail: String(err) });
      }
    }
    console.warn('[mock] no route for', method, path);
    return json(404, { status: 404, code: 'not_found', detail: `Mock has no route for ${method} ${path}` });
  };
}

/** Small helpers for believable mock data. */
export const mockUtil = {
  ago(ms: number): string {
    return new Date(Date.now() - ms).toISOString();
  },
  series(points: number, base: number, jitter: number, stepMs = 5 * 60_000): { t: number; v: number }[] {
    const now = Date.now();
    let v = base;
    return Array.from({ length: points }, (_, i) => {
      v = Math.max(0, v + (Math.random() - 0.5) * jitter);
      return { t: now - (points - 1 - i) * stepMs, v: Math.round(v * 100) / 100 };
    });
  },
  id(prefix = ''): string {
    return `${prefix}${Math.random().toString(36).slice(2, 10)}`;
  }
};
