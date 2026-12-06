/*
 * Kronos API client: the one way every Kronos app talks to its backend.
 *
 * - Same-origin `fetch` with cookies, JSON in and out.
 * - Errors are RFC 9457 problem details (`application/problem+json`) and surface as `ApiError`
 *   with a stable `code` to switch on.
 * - 401 responses call `onUnauthorized` (default: redirect to `/login?return_to=…`).
 */

export interface FieldError {
  field: string;
  message: string;
}

/** Error thrown for every non-2xx response (and network failures, `status === 0`). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail?: string;
  readonly errors: FieldError[];
  readonly requestId?: string;

  constructor(init: {
    status: number;
    code: string;
    title?: string;
    detail?: string;
    errors?: FieldError[];
    requestId?: string;
  }) {
    super(init.detail || init.title || init.code);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.detail = init.detail;
    this.errors = init.errors ?? [];
    this.requestId = init.requestId;
  }

  /** Message for a specific form field, if the server reported one. */
  fieldError(field: string): string | undefined {
    return this.errors.find((e) => e.field === field)?.message;
  }
}

/** Human readable message for any thrown value (for toasts and error states). */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return 'An unexpected error occurred';
}

export type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  query?: Record<string, QueryValue | QueryValue[]>;
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

export interface ApiClientOptions {
  /** Prefix for relative paths. Default: `/api/v1`. */
  baseUrl?: string;
  /** Called on 401. Default: redirect to `/login?return_to=<current path>`. */
  onUnauthorized?: (err: ApiError) => void;
  /** Custom fetch (SvelteKit `load` passes its own). */
  fetch?: typeof fetch;
}

export interface ApiClient {
  get<T>(path: string, opts?: Omit<RequestOptions, 'body'>): Promise<T>;
  post<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  put<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  patch<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  delete<T = void>(path: string, opts?: RequestOptions): Promise<T>;
  request<T>(method: string, path: string, opts?: RequestOptions): Promise<T>;
  /** Absolute URL for `path` (for links, `EventSource`, WebSockets). */
  url(path: string, query?: RequestOptions['query']): string;
}

function defaultUnauthorized(): void {
  if (typeof window === 'undefined') return;
  const { pathname, search } = window.location;
  if (pathname.startsWith('/login')) return;
  const returnTo = encodeURIComponent(pathname + search);
  window.location.assign(`/login?return_to=${returnTo}`);
}

function buildUrl(baseUrl: string, path: string, query?: RequestOptions['query']): string {
  const full = /^https?:\/\//.test(path) || path.startsWith('/api/') ? path : `${baseUrl}${path.startsWith('/') ? '' : '/'}${path}`;
  if (!query) return full;
  const params = new URLSearchParams();
  for (const [key, raw] of Object.entries(query)) {
    for (const value of Array.isArray(raw) ? raw : [raw]) {
      if (value !== undefined && value !== null) params.append(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${full}${full.includes('?') ? '&' : '?'}${qs}` : full;
}

async function toApiError(res: Response): Promise<ApiError> {
  const requestId = res.headers.get('x-request-id') ?? undefined;
  let body: Record<string, unknown> = {};
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    // non-JSON error body (proxy error page, …)
  }
  const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
  return new ApiError({
    status: res.status,
    code: str(body.code) ?? str(body.error) ?? `http_${res.status}`,
    title: str(body.title) ?? res.statusText,
    detail: str(body.detail) ?? str(body.message),
    errors: Array.isArray(body.errors) ? (body.errors as FieldError[]) : [],
    requestId
  });
}

/** Creates an API client. Usually one instance per app in `src/lib/api/client.ts`. */
export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  const baseUrl = (options.baseUrl ?? '/api/v1').replace(/\/$/, '');
  const onUnauthorized = options.onUnauthorized ?? defaultUnauthorized;

  async function request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    const headers = new Headers(opts.headers);
    headers.set('Accept', 'application/json, application/problem+json');
    let body: BodyInit | undefined;
    if (opts.body instanceof FormData || opts.body instanceof Blob) {
      body = opts.body;
    } else if (opts.body !== undefined) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(opts.body);
    }

    let res: Response;
    try {
      res = await (options.fetch ?? fetch)(buildUrl(baseUrl, path, opts.query), {
        method,
        headers,
        body,
        credentials: 'same-origin',
        signal: opts.signal
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      throw new ApiError({ status: 0, code: 'network_error', detail: 'Network error: the server is unreachable.' });
    }

    if (!res.ok) {
      const err = await toApiError(res);
      if (res.status === 401) onUnauthorized(err);
      throw err;
    }
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  return {
    request,
    get: (path, opts) => request('GET', path, opts),
    post: (path, body, opts) => request('POST', path, { ...opts, body }),
    put: (path, body, opts) => request('PUT', path, { ...opts, body }),
    patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
    delete: (path, opts) => request('DELETE', path, opts),
    url: (path, query) => buildUrl(baseUrl, path, query)
  };
}
