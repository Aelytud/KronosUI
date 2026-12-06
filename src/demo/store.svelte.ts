// Client side of the demo: one reactive cache of the mock API, kept current
// by the server-sent event stream. Pages read from `db` and call `api`.
import { untrack } from 'svelte';
import { pushToast } from '$lib';
import type {
  AlertRule,
  Client,
  Device,
  Host,
  LogEntry,
  Network,
  Site,
  SiteId,
  Snapshot,
  StreamEvents,
  TimeRange,
  Tunnel,
  Zone
} from './types.js';

/* ---------- HTTP ---------- */

export class ApiFailure extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new ApiFailure(0, 'The control plane is not reachable');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiFailure(res.status, (data as { error?: string }).error ?? res.statusText);
  return data as T;
}

/** Run a mutation, toast on failure, return null instead of throwing. */
export async function act<T>(
  promise: Promise<T>,
  opts: { success?: string; description?: string } = {}
): Promise<T | null> {
  try {
    const out = await promise;
    if (opts.success) pushToast({ title: opts.success, description: opts.description, tone: 'success' });
    return out;
  } catch (err) {
    const e = err as ApiFailure;
    pushToast({
      title: e.status ? `Request failed (${e.status})` : 'Request failed',
      description: e.message,
      tone: 'danger'
    });
    return null;
  }
}

export const api = {
  host: (id: number, action: 'start' | 'stop' | 'reboot' | 'heal' | 'fault') =>
    act(request<Host>('POST', `/api/hosts/${id}/${action}`)),
  deleteHost: (id: number) => act(request('DELETE', `/api/hosts/${id}`)),
  createHost: (body: unknown) => request<Host>('POST', '/api/hosts', body),
  exec: (id: number, cmd: string) =>
    request<{ output: string[] }>('POST', `/api/hosts/${id}/exec`, { cmd }),
  device: (id: string, action: 'restart' | 'upgrade' | 'locate' | 'power-cycle') =>
    act(request<Device>('POST', `/api/devices/${id}/${action}`)),
  port: (id: string, idx: number, action: 'enable' | 'disable' | 'poe-cycle') =>
    act(request<Device>('POST', `/api/devices/${id}/ports/${idx}/${action}`)),
  client: (mac: string, action: 'block' | 'unblock' | 'reconnect') =>
    act(request<Client>('POST', `/api/clients/${encodeURIComponent(mac)}/${action}`)),
  renameClient: (mac: string, name: string) =>
    act(request<Client>('PATCH', `/api/clients/${encodeURIComponent(mac)}`, { name })),
  silence: (id: string, minutes: number | null) =>
    act(request<AlertRule>('POST', `/api/alerts/${id}/silence`, { minutes })),
  settings: (patch: Partial<Snapshot['settings']>) =>
    act(request<Snapshot['settings']>('PATCH', '/api/settings', patch)),
  reset: () => act(request('POST', '/api/reset'), { success: 'Demo data reset' })
};

/* ---------- Reactive cache ---------- */

type Conn = 'connecting' | 'live' | 'offline';

class Db {
  ready = $state(false);
  conn = $state<Conn>('connecting');
  lastTick = $state<number>(0);
  serverOffset = 0;

  sites = $state<Site[]>([]);
  hosts = $state<Host[]>([]);
  devices = $state<Device[]>([]);
  networks = $state<Network[]>([]);
  clients = $state<Client[]>([]);
  zones = $state<Zone[]>([]);
  alerts = $state<AlertRule[]>([]);
  logs = $state<LogEntry[]>([]);
  tunnels = $state<Tunnel[]>([]);
  settings = $state<Snapshot['settings']>({ faultApi: false, liveTicks: true });

  /** WAN samples from the live stream, newest last (2 s apart). */
  wanLive = $state<{ t: number; rx: number; tx: number }[]>([]);

  /* UI state shared across pages */
  siteId = $state<SiteId>('fra-01');
  zoneId = $state<string>('unyct.com');
  range = $state<TimeRange>('24h');
  /** Auto-refresh for range queries, in seconds; 0 = off. */
  refresh = $state<number>(30);

  site = $derived(this.sites.find((s) => s.id === this.siteId));
  zone = $derived(this.zones.find((z) => z.id === this.zoneId));
  siteHosts = $derived(this.hosts.filter((h) => h.site === this.siteId));
  siteDevices = $derived(this.devices.filter((d) => d.site === this.siteId));
  siteClients = $derived(this.clients.filter((c) => c.site === this.siteId));
  siteNetworks = $derived(this.networks.filter((n) => n.site === this.siteId));
  siteAlerts = $derived(this.alerts.filter((a) => a.site === this.siteId));
  firing = $derived(this.siteAlerts.filter((a) => a.state === 'firing'));
  unhealthyHosts = $derived(
    this.siteHosts.filter((h) => h.state === 'Degraded' || h.state === 'Failed')
  );
  offlineDevices = $derived(this.siteDevices.filter((d) => d.state === 'offline'));

  now(): number {
    return Date.now() + this.serverOffset;
  }

  apply(s: Snapshot): void {
    this.serverOffset = Date.parse(s.serverTime) - Date.now();
    this.sites = s.sites;
    this.hosts = s.hosts;
    this.devices = s.devices;
    this.networks = s.networks;
    this.clients = s.clients;
    this.zones = s.zones;
    this.alerts = s.alerts;
    this.logs = s.logs;
    this.tunnels = s.tunnels;
    this.settings = s.settings;
    this.ready = true;
  }
}

export const db = new Db();

/* Persist a few UI choices. */
const PREFS = 'kronos-demo-prefs';
function loadPrefs(): void {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}');
    if (p.siteId) db.siteId = p.siteId;
    if (p.zoneId) db.zoneId = p.zoneId;
    if (p.range) db.range = p.range;
    if (typeof p.refresh === 'number') db.refresh = p.refresh;
  } catch {
    /* ignore */
  }
}

export function savePrefs(): void {
  localStorage.setItem(
    PREFS,
    JSON.stringify({ siteId: db.siteId, zoneId: db.zoneId, range: db.range, refresh: db.refresh })
  );
}

function upsert<T>(list: T[], item: T, key: (x: T) => unknown): T[] {
  const k = key(item);
  const i = list.findIndex((x) => key(x) === k);
  if (i < 0) return [item, ...list];
  const next = list.slice();
  next[i] = item;
  return next;
}

let source: EventSource | null = null;

async function loadSnapshot(): Promise<void> {
  db.apply(await request<Snapshot>('GET', '/api/snapshot'));
}

/** Start the client: load the snapshot and follow the event stream. Idempotent. */
export function connect(): void {
  if (source || typeof window === 'undefined') return;
  loadPrefs();
  loadSnapshot().catch(() => (db.conn = 'offline'));

  source = new EventSource('/api/stream');
  source.onopen = () => {
    if (db.conn === 'offline') void loadSnapshot();
    db.conn = 'live';
  };
  source.onerror = () => (db.conn = 'offline');

  const on = <K extends keyof StreamEvents>(name: K, fn: (d: StreamEvents[K]) => void) =>
    source!.addEventListener(name, (e) => fn(JSON.parse((e as MessageEvent).data)));

  on('host', (h) => {
    db.hosts = upsert(db.hosts, h, (x) => x.id);
  });
  on('host:removed', ({ id }) => {
    db.hosts = db.hosts.filter((h) => h.id !== id);
  });
  on('device', (d) => {
    db.devices = upsert(db.devices, d, (x) => x.id);
  });
  on('client', (c) => {
    db.clients = upsert(db.clients, c, (x) => x.mac);
  });
  on('alert', (a) => {
    db.alerts = upsert(db.alerts, a, (x) => x.id);
  });
  on('log', (l) => {
    db.logs = db.logs.length > 800 ? [...db.logs.slice(-600), l] : [...db.logs, l];
  });
  on('notice', (n) => pushToast({ title: n.title, description: n.description, tone: n.tone }));
  on('reset', () => void loadSnapshot());
  on('tick', (t) => {
    db.lastTick = Date.parse(t.time);
    const hosts = new Map(t.hosts.map((h) => [h.id, h]));
    for (const h of db.hosts) {
      const u = hosts.get(h.id);
      if (u) {
        h.cpu = u.cpu;
        h.memUsed = u.memUsed;
      }
    }
    const devs = new Map(t.devices.map((d) => [d.id, d]));
    for (const d of db.devices) {
      const u = devs.get(d.id);
      if (u) Object.assign(d, u);
    }
    const cls = new Map(t.clients.map((c) => [c.mac, c]));
    for (const c of db.clients) {
      const u = cls.get(c.mac);
      if (u) Object.assign(c, u);
    }
    db.wanLive = [...db.wanLive.slice(-89), { t: db.lastTick, rx: t.wan.rx, tx: t.wan.tx }];
  });
}

/* ---------- Range queries ---------- */

/**
 * A fetched resource that follows its key (site, range…) and the global
 * auto-refresh. Old data stays visible while refreshing.
 * Create it during component init.
 */
// Last answer per key, kept across page visits: a page shows what it had at once and
// refreshes quietly, instead of flashing skeletons every time it is opened.
const queryCache = new Map<string, { data: unknown; at: number }>();

export function query<T>(key: () => string, fetcher: () => Promise<T>) {
  const first = queryCache.get(untrack(key));
  const q = $state({
    data: (first?.data ?? null) as T | null,
    error: null as ApiFailure | null,
    loading: !first,
    refreshing: false,
    updatedAt: first?.at ?? 0
  });

  let seq = 0;
  async function run(initial: boolean): Promise<void> {
    const mine = ++seq;
    const k = untrack(key);
    if (initial) {
      const hit = queryCache.get(k);
      if (hit) {
        q.data = hit.data as T;
        q.updatedAt = hit.at;
      }
      q.loading = q.data === null;
    }
    q.refreshing = !q.loading;
    try {
      const data = await fetcher();
      if (mine !== seq) return;
      q.data = data;
      q.error = null;
      q.updatedAt = Date.now();
      queryCache.set(k, { data, at: q.updatedAt });
    } catch (err) {
      if (mine !== seq) return;
      q.error = err as ApiFailure;
    } finally {
      if (mine === seq) {
        q.loading = false;
        q.refreshing = false;
      }
    }
  }

  $effect(() => {
    key();
    untrack(() => void run(true));
  });

  $effect(() => {
    const every = db.refresh;
    if (!every) return;
    const t = setInterval(() => untrack(() => void run(false)), every * 1000);
    return () => clearInterval(t);
  });

  return {
    get data() {
      return q.data;
    },
    get error() {
      return q.error;
    },
    get loading() {
      return q.loading;
    },
    get refreshing() {
      return q.refreshing;
    },
    get updatedAt() {
      return q.updatedAt;
    },
    reload: () => run(false)
  };
}
