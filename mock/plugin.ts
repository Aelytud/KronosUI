import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Connect, Plugin } from 'vite';
import type { SiteId } from '../src/demo/types.ts';
import * as sim from './sim.ts';

type Params = Record<string, string>;
type Handler = (ctx: { params: Params; query: URLSearchParams; body: any }) => unknown | Promise<unknown>;

const routes: { method: string; pattern: RegExp; keys: string[]; handler: Handler }[] = [];

function route(method: string, path: string, handler: Handler): void {
  const keys: string[] = [];
  const pattern = new RegExp(
    '^' + path.replace(/:(\w+)/g, (_, k: string) => (keys.push(k), '([^/]+)')) + '/?$'
  );
  routes.push({ method, pattern, keys, handler });
}

const site = (q: URLSearchParams): SiteId => (q.get('site') === 'lab-01' ? 'lab-01' : 'fra-01');
const range = (q: URLSearchParams) => {
  const r = q.get('range');
  return sim.isRange(r) ? r : '24h';
};

/* ---------- Routes ---------- */

route('GET', '/api/snapshot', () => sim.snapshot());
route('GET', '/api/settings', () => sim.getSettings());
route('PATCH', '/api/settings', ({ body }) => sim.setSettings(body));
route('POST', '/api/reset', () => (sim.reset(), { ok: true }));

route('GET', '/api/metrics', ({ query }) => sim.metrics(site(query), range(query)));

route('POST', '/api/hosts', ({ body }) => sim.createHost(body));
route('POST', '/api/hosts/:id/exec', ({ params, body }) => ({ output: sim.execCommand(Number(params.id), String(body?.cmd ?? '')) }));
route('POST', '/api/hosts/:id/:action', ({ params }) => sim.hostAction(Number(params.id), params.action!));
route('DELETE', '/api/hosts/:id', ({ params }) => (sim.deleteHost(Number(params.id)), { ok: true }));

route('POST', '/api/devices/:id/ports/:idx/:action', ({ params }) => sim.portAction(params.id!, Number(params.idx), params.action!));
route('POST', '/api/devices/:id/:action', ({ params }) => sim.deviceAction(params.id!, params.action!));

route('PATCH', '/api/clients/:mac', ({ params, body }) => sim.renameClient(decodeURIComponent(params.mac!), String(body?.name ?? '')));
route('POST', '/api/clients/:mac/:action', ({ params }) => sim.clientAction(decodeURIComponent(params.mac!), params.action!));

route('GET', '/api/zones/:zone/dns', ({ params }) => sim.listRecords(params.zone!));
route('POST', '/api/zones/:zone/dns', ({ params, body }) => sim.createRecord(params.zone!, body));
route('PATCH', '/api/zones/:zone/dns/:id', ({ params, body }) => sim.updateRecord(params.zone!, params.id!, body));
route('DELETE', '/api/zones/:zone/dns/:id', ({ params }) => (sim.deleteRecord(params.zone!, params.id!), { ok: true }));
route('PATCH', '/api/zones/:zone/settings', ({ params, body }) => sim.updateZoneSettings(params.zone!, body));
route('POST', '/api/zones/:zone/purge', ({ params, body }) => sim.purgeCache(params.zone!, body?.urls ?? null));
route('GET', '/api/zones/:zone/analytics', ({ params, query }) => sim.traffic(params.zone!, range(query)));
route('GET', '/api/zones/:zone/security', ({ params, query }) => sim.securityEvents(params.zone!, range(query)));

route('POST', '/api/alerts/:id/silence', ({ params, body }) => sim.silenceAlert(params.id!, body?.minutes ?? null));

/* ---------- Plumbing ---------- */

function send(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(data));
}

async function readBody(req: IncomingMessage): Promise<any> {
  if (req.method === 'GET' || req.method === 'HEAD') return null;
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    throw new sim.ApiError(400, 'body must be JSON');
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function stream(req: IncomingMessage, res: ServerResponse): void {
  res.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-store',
    connection: 'keep-alive'
  });
  res.write('retry: 2000\n\n');
  const off = sim.subscribe((event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  });
  const ping = setInterval(() => res.write(': ping\n\n'), 15_000);
  req.on('close', () => {
    off();
    clearInterval(ping);
  });
}

const middleware: Connect.NextHandleFunction = async (req, res, next) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (!url.pathname.startsWith('/api/')) return next();

  if (url.pathname === '/api/stream') return stream(req, res);

  const method = req.method ?? 'GET';
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = r.pattern.exec(url.pathname);
    if (!m) continue;
    const params: Params = {};
    r.keys.forEach((k, i) => (params[k] = m[i + 1]!));
    try {
      const body = await readBody(req);
      // Real networks are not instant: every call takes 120–420 ms, and a
      // little longer for analytics, so loading states are actually seen.
      const heavy = url.pathname.includes('/analytics') || url.pathname.includes('/metrics');
      await sleep((heavy ? 260 : 120) + Math.random() * 300);
      if (sim.getSettings().faultApi && !url.pathname.startsWith('/api/settings') && url.pathname !== '/api/snapshot') {
        return send(res, 504, { error: 'upstream timed out after 3000 ms (simulated)' });
      }
      const data = await r.handler({ params, query: url.searchParams, body });
      return send(res, method === 'POST' && url.pathname.endsWith('/dns') ? 201 : 200, data);
    } catch (err) {
      if (err instanceof sim.ApiError) return send(res, err.status, { error: err.message });
      console.error('[mock-api]', err);
      return send(res, 500, { error: String(err) });
    }
  }
  send(res, 404, { error: `no route for ${method} ${url.pathname}` });
};

export function mockApi(): Plugin {
  return {
    name: 'kronos-mock-api',
    configureServer(server) {
      sim.start();
      server.middlewares.use(middleware);
      server.httpServer?.on('close', () => sim.stop());
    },
    configurePreviewServer(server) {
      sim.start();
      server.middlewares.use(middleware);
    }
  };
}
