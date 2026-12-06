import type {
  ActivityEvent,
  AlertRule,
  AlertState,
  Client,
  Device,
  DnsRecord,
  Host,
  LogEntry,
  MetricsResponse,
  Network,
  SecurityEvent,
  SiteId,
  Snapshot,
  StreamEvents,
  TimeRange,
  TrafficSummary,
  Tunnel,
  Zone
} from '../src/demo/types.ts';
import {
  ALERT_RULES,
  SITES,
  seedClients,
  seedDevices,
  seedDns,
  seedHosts,
  seedNetworks,
  seedTunnels,
  seedZones
} from './seed.ts';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const iso = (t = Date.now()) => new Date(t).toISOString();
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round = (v: number, d = 0) => Number(v.toFixed(d));
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]!;

/** Deterministic noise in [-1, 1] for a key and integer bucket. */
function noise(key: string, n: number): number {
  let h = 2166136261 ^ n;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295 * 2 - 1;
}

/** Daily curve, 0..1, low at 04:00 and high around 20:00. */
function diurnal(t: number, peakHour = 20): number {
  const h = new Date(t).getHours() + new Date(t).getMinutes() / 60;
  return 0.5 + 0.5 * Math.cos(((h - peakHour) / 24) * Math.PI * 2);
}

export const RANGES: Record<TimeRange, { ms: number; bucket: number; label: string }> = {
  '15m': { ms: 15 * MIN, bucket: 5_000, label: '5 s buckets' },
  '1h': { ms: HOUR, bucket: 15_000, label: '15 s buckets' },
  '6h': { ms: 6 * HOUR, bucket: 90_000, label: '90 s buckets' },
  '24h': { ms: DAY, bucket: 5 * MIN, label: '5 min buckets' },
  '7d': { ms: 7 * DAY, bucket: 30 * MIN, label: '30 min buckets' },
  '30d': { ms: 30 * DAY, bucket: 2 * HOUR, label: '2 h buckets' }
};

export function isRange(v: string | null): v is TimeRange {
  return v !== null && v in RANGES;
}

function buckets(range: TimeRange): number[] {
  const { ms, bucket } = RANGES[range];
  const end = Math.floor(Date.now() / bucket) * bucket;
  const out: number[] = [];
  for (let t = end - ms + bucket; t <= end; t += bucket) out.push(t);
  return out;
}

function series(
  key: string,
  ts: number[],
  bucket: number,
  f: (t: number) => number,
  jitter: number,
  digits = 0
): number[] {
  return ts.map((t, i) => {
    const n1 = noise(key, Math.floor(t / bucket));
    const n2 = noise(key + ':hf', i);
    const wave = Math.sin(i * 0.23 + n1 * 0.5) * 0.06;
    const burst = n1 > 0.84 ? (n1 - 0.84) * 1.9 : 0;
    const val = f(t) * (1 + n1 * jitter * 0.7 + n2 * jitter * 0.35 + wave + burst);
    return round(Math.max(0, val), digits);
  });
}

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

interface RuleRuntime {
  rule: AlertRule;
  activeTicks: number;
}

interface State {
  hosts: Host[];
  devices: Device[];
  networks: Network[];
  clients: Client[];
  zones: Zone[];
  dns: DnsRecord[];
  tunnels: Tunnel[];
  rules: RuleRuntime[];
  logs: LogEntry[];
  settings: { faultApi: boolean; liveTicks: boolean };
  annotations: { t: number; label: string; site: SiteId }[];
}

let logSeq = 0;

function fresh(): State {
  const rules: RuleRuntime[] = ALERT_RULES.map((r) => ({
    rule: {
      ...r,
      state: 'normal',
      activeSince: null,
      lastEval: iso(),
      value: null,
      silencedUntil: null,
      history: []
    },
    activeTicks: 0
  }));
  const s: State = {
    hosts: seedHosts(),
    devices: seedDevices(),
    networks: seedNetworks(),
    clients: seedClients(),
    zones: seedZones(),
    dns: seedDns(),
    tunnels: seedTunnels(),
    rules,
    logs: [],
    settings: { faultApi: false, liveTicks: true },
    annotations: [
      { t: Date.now() - 5 * HOUR, label: 'deploy keto 0.14.2', site: 'fra-01' },
      { t: Date.now() - 31 * HOUR, label: 'firmware sw-core-01', site: 'fra-01' },
      { t: Date.now() - 4 * DAY, label: 'ups test', site: 'fra-01' }
    ]
  };
  return s;
}

let S = fresh();

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

type Listener = <K extends keyof StreamEvents>(event: K, data: StreamEvents[K]) => void;
const listeners = new Set<Listener>();

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit<K extends keyof StreamEvents>(event: K, data: StreamEvents[K]): void {
  for (const fn of listeners) fn(event, data);
}

function log(level: LogEntry['level'], source: string, msg: string, site: SiteId = 'fra-01'): void {
  const entry: LogEntry = { id: ++logSeq, time: iso(), level, source, site, msg };
  S.logs.push(entry);
  if (S.logs.length > 600) S.logs.splice(0, S.logs.length - 600);
  emit('log', entry);
}

function notice(title: string, tone: StreamEvents['notice']['tone'], description?: string): void {
  emit('notice', { title, tone, description });
}

/* Seed a believable log backlog. */
function backfillLogs(): void {
  const lines: [LogEntry['level'], string, string][] = [
    ['info', 'keto-operator', 'reconciled workspace ws-901a on k8s-gpu-01'],
    ['debug', 'autoland', 'served app manifest to uid=elia (4 apps)'],
    ['info', 'pbs-01', 'backup job vm/1001 finished in 4m12s (38.2 GiB)'],
    ['info', 'gw-fra-01', 'dhcp: lease 10.10.1.43 renewed for f0:99:b6:12:7c:08'],
    ['warn', 'etcd', 'mgmt-02 fell 3 revisions behind raft leader'],
    ['info', 'traefik', 'GET keto.unyct.com/api/v1/workspaces 200 18ms'],
    ['error', 'elytra-01', 'veth0 carrier lost on bridge vmbr2'],
    ['warn', 'sw-core-01', 'port 3 (ap-garage) link down, PoE 0.0 W'],
    ['info', 'homemanager', 'surrealdb LIVE SELECT pushed 14 sensor deltas'],
    ['info', 'cert-manager', 'certificate auth-unyct-com renewed, expires in 89d']
  ];
  const now = Date.now();
  // ~40 minutes of steady traffic so the log volume chart starts full, not empty.
  const backlog: LogEntry[] = [];
  for (let t = now - 40 * MIN; t < now - 20_000; t += 4_000 + Math.random() * 6_000) {
    const [level, source, msg] = LOG_POOL[Math.floor(Math.random() * LOG_POOL.length)]!;
    backlog.push({ id: 0, time: iso(t), level, source, site: 'fra-01', msg: msg() });
  }
  lines.forEach(([level, source, msg], i) => {
    backlog.push({ id: 0, time: iso(now - (lines.length - i) * 97_000 - 11_000), level, source, site: 'fra-01', msg });
  });
  backlog.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  for (const l of backlog) S.logs.push({ ...l, id: ++logSeq });
}

/* ------------------------------------------------------------------ */
/* Lookup + mutation                                                   */
/* ------------------------------------------------------------------ */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

function findHost(id: number): Host {
  const h = S.hosts.find((x) => x.id === id);
  if (!h) throw new ApiError(404, `host ${id} not found`);
  return h;
}

function findDevice(id: string): Device {
  const d = S.devices.find((x) => x.id === id);
  if (!d) throw new ApiError(404, `device ${id} not found`);
  return d;
}

function findClient(mac: string): Client {
  const c = S.clients.find((x) => x.mac === mac);
  if (!c) throw new ApiError(404, `client ${mac} not found`);
  return c;
}

function findZone(id: string): Zone {
  const z = S.zones.find((x) => x.id === id);
  if (!z) throw new ApiError(404, `zone ${id} not found`);
  return z;
}

function patchHost(h: Host, patch: Partial<Host>, event?: Omit<ActivityEvent, 'time'>): void {
  Object.assign(h, patch);
  if (event) h.events = [{ time: iso(), ...event }, ...h.events].slice(0, 12);
  emit('host', h);
}

function patchDevice(d: Device, patch: Partial<Device>, event?: Omit<ActivityEvent, 'time'>): void {
  Object.assign(d, patch);
  if (event) d.events = [{ time: iso(), ...event }, ...d.events].slice(0, 12);
  emit('device', d);
}

const later = (ms: number, fn: () => void) => setTimeout(fn, ms);

/* ------------------------------------------------------------------ */
/* Snapshot                                                            */
/* ------------------------------------------------------------------ */

export function snapshot(): Snapshot {
  return {
    serverTime: iso(),
    sites: SITES,
    hosts: S.hosts,
    devices: S.devices,
    networks: S.networks,
    clients: S.clients,
    zones: S.zones,
    alerts: S.rules.map((r) => r.rule),
    logs: S.logs.slice(-300),
    tunnels: S.tunnels,
    settings: S.settings
  };
}

export function getSettings() {
  return S.settings;
}

export function setSettings(patch: Partial<State['settings']>): State['settings'] {
  Object.assign(S.settings, patch);
  log('info', 'mock', `settings changed: ${JSON.stringify(patch)}`);
  return S.settings;
}

export function reset(): void {
  S = fresh();
  backfillLogs();
  settleAlerts();
  emit('reset', {});
}

/* ------------------------------------------------------------------ */
/* Compute actions                                                     */
/* ------------------------------------------------------------------ */

const BUSY: Host['state'][] = ['Booting', 'Stopping', 'Reconciling'];

export function hostAction(id: number, action: string, actor = 'elia'): Host {
  const h = findHost(id);
  if (BUSY.includes(h.state)) throw new ApiError(409, `${h.name} is ${h.state.toLowerCase()}`);

  switch (action) {
    case 'start': {
      if (h.state === 'Running') throw new ApiError(409, `${h.name} is already running`);
      patchHost(h, { state: 'Booting', cpu: 34, facts: 'Booting kernel, joining cluster' }, { title: 'Starting', actor, tone: 'info' });
      log('info', h.name, `starting ${h.kind} on ${h.node}`, h.site);
      later(2600, () => {
        patchHost(h, { state: 'Running', cpu: 16, memUsed: round(h.memMax * 0.38, 1), bootedAt: iso(), facts: 'Healthy' }, { title: 'Started', actor: 'kubelet', tone: 'success' });
        log('info', h.name, `ready on ${h.ip}`, h.site);
        notice(`${h.name} is running`, 'success');
      });
      return h;
    }
    case 'stop': {
      if (h.state === 'Stopped') throw new ApiError(409, `${h.name} is already stopped`);
      patchHost(h, { state: 'Stopping', facts: 'Draining connections' }, { title: 'Stopping', actor, tone: 'warning' });
      log('info', h.name, `draining workloads and shutting down`, h.site);
      later(2200, () => {
        patchHost(h, { state: 'Stopped', cpu: 0, memUsed: 0, bootedAt: null, facts: 'Powered off cleanly' }, { title: 'Stopped', actor: 'systemd', tone: 'info' });
        log('info', h.name, 'powered off (exit code 0)', h.site);
        notice(`${h.name} stopped`, 'info');
      });
      return h;
    }
    case 'reboot': {
      patchHost(h, { state: 'Stopping', facts: 'Reboot requested' }, { title: 'Rebooting', actor, tone: 'info' });
      log('info', h.name, 'reboot requested', h.site);
      later(1500, () => patchHost(h, { state: 'Booting', cpu: 42, memUsed: 1.2, facts: 'Booting kernel' }));
      later(3600, () => {
        patchHost(h, { state: 'Running', cpu: 18, memUsed: round(h.memMax * 0.42, 1), bootedAt: iso(), facts: 'Healthy' }, { title: 'Reboot complete', actor: 'systemd', tone: 'success' });
        log('info', h.name, 'reboot complete', h.site);
        notice(`${h.name} rebooted`, 'success');
      });
      return h;
    }
    case 'heal': {
      patchHost(h, { state: 'Reconciling', facts: 'Re-syncing state and links' }, { title: 'Reconciling', actor: 'operator', tone: 'info' });
      log('info', h.name, 'running automated recovery', h.site);
      later(3000, () => {
        patchHost(h, { state: 'Running', cpu: 19, memUsed: round(h.memMax * 0.45, 1), bootedAt: h.bootedAt ?? iso(), facts: 'Recovered, in sync' }, { title: 'Recovered', actor: 'operator', tone: 'success' });
        log('info', h.name, 'recovery succeeded', h.site);
        notice(`${h.name} recovered`, 'success');
      });
      return h;
    }
    case 'fault': {
      patchHost(h, { state: 'Degraded', cpu: 86, facts: 'Packet loss and high latency (injected)' }, { title: 'Degraded', detail: 'Fault injected', tone: 'warning' });
      log('warn', h.name, 'health check failed: 12% packet loss, p95 840ms', h.site);
      return h;
    }
    default:
      throw new ApiError(400, `unknown action ${action}`);
  }
}

export function deleteHost(id: number): void {
  const h = findHost(id);
  S.hosts = S.hosts.filter((x) => x !== h);
  log('warn', 'scheduler', `deleted ${h.kind} ${h.name} (${h.id})`, h.site);
  emit('host:removed', { id });
}

export function createHost(input: {
  site: SiteId;
  name: string;
  kind: Host['kind'];
  node: string;
  cores: number;
  memMax: number;
  diskMax: number;
  tags: string[];
}): Host {
  const name = input.name.trim();
  if (!/^[a-z0-9]([-a-z0-9]{0,61}[a-z0-9])?$/.test(name)) throw new ApiError(422, 'name must be a lowercase DNS label');
  if (S.hosts.some((h) => h.name === name)) throw new ApiError(409, `${name} already exists`);
  const id = Math.max(...S.hosts.map((h) => h.id)) + 1;
  const prefix = input.site === 'fra-01' ? '10.10.20.' : '10.20.10.';
  const used = new Set(S.hosts.map((h) => h.ip));
  let octet = 90;
  while (used.has(prefix + octet)) octet++;
  const h: Host = {
    id,
    site: input.site,
    name,
    kind: input.kind,
    role: input.kind === 'K8s' ? 'cluster' : 'server',
    node: input.node,
    ip: prefix + octet,
    cores: input.cores,
    cpu: 0,
    memUsed: 0,
    memMax: input.memMax,
    diskUsed: 2,
    diskMax: input.diskMax,
    bootedAt: null,
    state: 'Booting',
    tags: input.tags,
    facts: `Provisioning on ${input.node}`,
    uplink: input.node,
    events: [{ time: iso(), title: 'Provisioning', actor: 'elia', tone: 'info' }]
  };
  S.hosts.unshift(h);
  emit('host', h);
  log('info', 'scheduler', `allocated ${h.ip} for ${name} on ${input.node}`, input.site);
  later(1400, () => log('info', 'containerd', `pulled image for ${name} (312 MB)`, input.site));
  later(3200, () => {
    patchHost(h, { state: 'Running', cpu: 12, memUsed: round(h.memMax * 0.28, 1), bootedAt: iso(), facts: 'Healthy' }, { title: 'Started', actor: 'kubelet', tone: 'success' });
    log('info', name, `ready on ${h.ip}`, input.site);
    notice(`${name} is running`, 'success', `${h.ip} on ${h.node}`);
  });
  return h;
}

export function execCommand(id: number, raw: string): string[] {
  const h = findHost(id);
  const cmd = raw.trim();
  log('debug', `${h.name}:tty0`, `$ ${cmd}`, h.site);
  const up = h.state === 'Running' || h.state === 'Degraded';
  switch (cmd) {
    case '':
      return [];
    case 'help':
      return ['status  uptime  ps  df -h  free -h  ip a  reboot  heal  clear'];
    case 'status':
      return [`${h.name} ${h.state.toLowerCase()} cpu=${h.cpu}% mem=${h.memUsed}/${h.memMax}G disk=${h.diskUsed}/${h.diskMax}G`, h.facts];
    case 'uptime':
      return up ? [`up ${fmtAge(h.bootedAt)}, load average: ${(h.cpu / 25).toFixed(2)}, 0.42, 0.38`] : ['host is powered off'];
    case 'df -h': {
      const pct = Math.round((h.diskUsed / h.diskMax) * 100);
      return ['Filesystem  Size  Used  Avail  Use%  Mounted on', `/dev/vda1   ${h.diskMax}G  ${h.diskUsed}G  ${h.diskMax - h.diskUsed}G  ${pct}%  /`];
    }
    case 'free -h':
      return ['       total   used   free', `Mem:   ${h.memMax}G   ${h.memUsed}G   ${round(h.memMax - h.memUsed, 1)}G`];
    case 'ip a':
      return ['1: lo: <LOOPBACK,UP> inet 127.0.0.1/8', `2: eth0: <BROADCAST,UP> inet ${h.ip}/24`];
    case 'ps':
      return up
        ? ['PID  COMMAND        CPU%  MEM', '1    systemd         0.2   14M', '412  containerd      2.1   92M', `819  ${h.name.padEnd(14)} ${String(h.cpu).padStart(4)}  ${h.memUsed}G`]
        : ['host is powered off'];
    case 'reboot':
      hostAction(id, 'reboot', `${h.name}:tty0`);
      return ['System is going down for reboot now.'];
    case 'heal':
      hostAction(id, 'heal', `${h.name}:tty0`);
      return ['Reconciliation started.'];
    default:
      return [`sh: ${cmd.split(' ')[0]}: command not found`];
  }
}

function fmtAge(isoTime: string | null): string {
  if (!isoTime) return '–';
  const ms = Date.now() - Date.parse(isoTime);
  if (ms < HOUR) return `${Math.max(1, Math.round(ms / MIN))} min`;
  if (ms < DAY) return `${Math.round(ms / HOUR)} h`;
  return `${Math.round(ms / DAY)} d`;
}

/* ------------------------------------------------------------------ */
/* Network actions                                                     */
/* ------------------------------------------------------------------ */

export function deviceAction(id: string, action: string): Device {
  const d = findDevice(id);
  if (d.state === 'updating' || d.state === 'restarting') throw new ApiError(409, `${d.name} is ${d.state}`);
  switch (action) {
    case 'restart': {
      patchDevice(d, { state: 'restarting', rxMbps: 0, txMbps: 0 }, { title: 'Restarting', actor: 'elia', tone: 'info' });
      log('info', d.name, 'restart requested', d.site);
      later(4500, () => {
        patchDevice(d, { state: 'online', bootedAt: iso(), cpu: 30 }, { title: 'Back online', tone: 'success' });
        log('info', d.name, 'adopted and provisioned', d.site);
        notice(`${d.name} is back online`, 'success');
      });
      return d;
    }
    case 'upgrade': {
      if (d.firmware === d.firmwareLatest) throw new ApiError(409, `${d.name} already runs ${d.firmware}`);
      const target = d.firmwareLatest;
      patchDevice(d, { state: 'updating' }, { title: `Updating to ${target}`, actor: 'elia', tone: 'info' });
      log('info', d.name, `downloading firmware ${target}`, d.site);
      later(3000, () => log('info', d.name, `flashing ${target}, device will reboot`, d.site));
      later(6500, () => {
        patchDevice(d, { state: 'online', firmware: target, bootedAt: iso() }, { title: `Firmware ${target} installed`, tone: 'success' });
        log('info', d.name, `running firmware ${target}`, d.site);
        notice(`${d.name} updated to ${target}`, 'success');
      });
      return d;
    }
    case 'locate': {
      log('info', d.name, 'locate LED flashing for 30 s', d.site);
      patchDevice(d, {}, { title: 'Locate LED on', actor: 'elia' });
      return d;
    }
    case 'power-cycle': {
      // Used to bring the offline AP back: cycles PoE on its uplink port.
      if (d.state !== 'offline') throw new ApiError(409, `${d.name} is online`);
      const [swId, portStr] = (d.uplink ?? '').split(':');
      const sw = swId ? S.devices.find((x) => x.id === swId) : undefined;
      log('info', swId ?? 'switch', `PoE cycle on port ${portStr} for ${d.name}`, d.site);
      patchDevice(d, { state: 'adopting' }, { title: 'PoE power cycle', actor: 'elia', tone: 'info' });
      later(5000, () => {
        if (sw) {
          const p = sw.ports.find((x) => x.idx === Number(portStr));
          if (p) Object.assign(p, { up: true, speed: 1000, poe: 11.2, peer: d.id });
          emit('device', sw);
        }
        patchDevice(d, { state: 'online', bootedAt: iso(), cpu: 25, mem: 41 }, { title: 'Connected', detail: `${swId} port ${portStr}`, tone: 'success' });
        log('info', d.name, 'connected and adopted', d.site);
        notice(`${d.name} is online`, 'success');
      });
      return d;
    }
    default:
      throw new ApiError(400, `unknown action ${action}`);
  }
}

export function portAction(id: string, idx: number, action: string): Device {
  const d = findDevice(id);
  const p = d.ports.find((x) => x.idx === idx);
  if (!p) throw new ApiError(404, `port ${idx} not found`);
  if (action === 'disable') {
    Object.assign(p, { up: false, rxMbps: 0, txMbps: 0 });
    log('warn', d.name, `port ${idx} (${p.name}) disabled by elia`, d.site);
  } else if (action === 'enable') {
    Object.assign(p, { up: Boolean(p.peer) });
    log('info', d.name, `port ${idx} (${p.name}) enabled`, d.site);
  } else if (action === 'poe-cycle') {
    if (p.poe === null) throw new ApiError(409, `port ${idx} has no PoE`);
    log('info', d.name, `PoE cycle on port ${idx}`, d.site);
  } else {
    throw new ApiError(400, `unknown action ${action}`);
  }
  emit('device', d);
  return d;
}

export function clientAction(mac: string, action: string): Client {
  const c = findClient(mac);
  if (action === 'block') {
    Object.assign(c, { blocked: true, rxMbps: 0, txMbps: 0 });
    log('warn', 'gw-fra-01', `client ${c.name} (${c.mac}) blocked`, c.site);
  } else if (action === 'unblock') {
    c.blocked = false;
    log('info', 'gw-fra-01', `client ${c.name} unblocked`, c.site);
  } else if (action === 'reconnect') {
    c.connectedAt = iso();
    log('info', c.via, `kicked ${c.name}, client reassociated`, c.site);
  } else if (action === 'rename') {
    // handled in rename
  } else {
    throw new ApiError(400, `unknown action ${action}`);
  }
  emit('client', c);
  return c;
}

export function renameClient(mac: string, name: string): Client {
  const c = findClient(mac);
  if (!name.trim()) throw new ApiError(422, 'name is required');
  c.name = name.trim();
  emit('client', c);
  return c;
}

/* ------------------------------------------------------------------ */
/* Edge: zones, DNS, analytics                                         */
/* ------------------------------------------------------------------ */

export function listRecords(zone: string): DnsRecord[] {
  findZone(zone);
  return S.dns.filter((r) => r.zone === zone);
}

const DNS_TYPES = ['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'SRV'] as const;

function validateRecord(r: Partial<DnsRecord>): void {
  if (!r.type || !DNS_TYPES.includes(r.type)) throw new ApiError(422, 'type must be one of ' + DNS_TYPES.join(', '));
  if (!r.name?.trim()) throw new ApiError(422, 'name is required');
  if (!r.content?.trim()) throw new ApiError(422, 'content is required');
  if (r.type === 'A' && !/^(\d{1,3}\.){3}\d{1,3}$/.test(r.content)) throw new ApiError(422, 'content must be an IPv4 address');
  if (r.type === 'AAAA' && !r.content.includes(':')) throw new ApiError(422, 'content must be an IPv6 address');
  if (r.proxied && !['A', 'AAAA', 'CNAME'].includes(r.type)) throw new ApiError(422, `${r.type} records cannot be proxied`);
}

let recSeq = 1000;

export function createRecord(zone: string, input: Partial<DnsRecord>): DnsRecord {
  findZone(zone);
  validateRecord(input);
  const r: DnsRecord = {
    id: `rec-${++recSeq}`,
    zone,
    type: input.type!,
    name: input.name!.trim(),
    content: input.content!.trim(),
    proxied: Boolean(input.proxied),
    ttl: input.ttl ?? 1,
    priority: input.priority,
    comment: input.comment,
    modifiedAt: iso()
  };
  S.dns.push(r);
  log('info', 'dns', `${zone}: created ${r.type} ${r.name} → ${r.content}`);
  return r;
}

export function updateRecord(zone: string, id: string, patch: Partial<DnsRecord>): DnsRecord {
  const r = S.dns.find((x) => x.zone === zone && x.id === id);
  if (!r) throw new ApiError(404, `record ${id} not found`);
  const next = { ...r, ...patch, id: r.id, zone: r.zone };
  validateRecord(next);
  Object.assign(r, next, { modifiedAt: iso() });
  log('info', 'dns', `${zone}: updated ${r.type} ${r.name}`);
  return r;
}

export function deleteRecord(zone: string, id: string): void {
  const r = S.dns.find((x) => x.zone === zone && x.id === id);
  if (!r) throw new ApiError(404, `record ${id} not found`);
  S.dns = S.dns.filter((x) => x !== r);
  log('warn', 'dns', `${zone}: deleted ${r.type} ${r.name}`);
}

export function updateZoneSettings(zone: string, patch: Partial<Zone['settings']>): Zone {
  const z = findZone(zone);
  Object.assign(z.settings, patch);
  for (const [k, v] of Object.entries(patch)) log('info', 'edge', `${zone}: ${k} set to ${String(v)}`);
  return z;
}

export function purgeCache(zone: string, urls: string[] | null): { purged: number } {
  findZone(zone);
  const n = urls?.length ?? 0;
  log('info', 'edge', urls ? `${zone}: purged ${n} URL(s)` : `${zone}: purged everything`);
  return { purged: urls ? n : 18_342 };
}

const PATHS = ['/', '/api/v1/workspaces', '/api/v1/session', '/auth/login', '/static/app.js', '/static/app.css', '/ws/stream', '/favicon.ico', '/wp-login.php', '/.env'];
const COUNTRIES: [string, string, number][] = [
  ['DE', 'Germany', 0.58], ['NL', 'Netherlands', 0.09], ['US', 'United States', 0.08], ['AT', 'Austria', 0.06],
  ['CH', 'Switzerland', 0.05], ['FR', 'France', 0.04], ['SG', 'Singapore', 0.03], ['CN', 'China', 0.02], ['BR', 'Brazil', 0.02]
];

export function traffic(zone: string, range: TimeRange): TrafficSummary {
  const z = findZone(zone);
  const { bucket, label } = RANGES[range];
  const ts = buckets(range);
  const scale = z.plan === 'Pro' ? 1 : 0.18;
  const perMin = bucket / MIN;
  const reqAt = (t: number) => (120 + 380 * diurnal(t)) * scale * perMin * (z.settings.underAttack ? 0.6 : 1);
  const requests = series(zone + 'req', ts, bucket, reqAt, 0.18);
  const cachedRatio = z.settings.developmentMode ? 0.05 : z.settings.cacheLevel === 'aggressive' ? 0.71 : 0.62;
  const cached = requests.map((r, i) => Math.round(r * clamp(cachedRatio + noise(zone + 'cache', i) * 0.06, 0, 1)));
  const bandwidthMb = requests.map((r, i) => round(r * (0.085 + noise(zone + 'bw', i) * 0.02), 1));
  const threats = series(zone + 'thr', ts, bucket, (t) => (2 + 6 * diurnal(t, 3)) * perMin * scale * (z.settings.botFight ? 1.4 : 1), 0.9);
  // An attack burst three hours ago makes the chart worth reading.
  const burstAt = Date.now() - 3 * HOUR;
  // Ramps up and down over ~40 min (bell shaped), peaking at about 8x the usual rate.
  const burstW = Math.max(bucket * 1.5, 14 * MIN);
  ts.forEach((t, i) => {
    const d = (t - burstAt) / burstW;
    if (Math.abs(d) < 2.5) threats[i] = Math.round((threats[i] ?? 0) + 46 * perMin * scale * Math.exp(-d * d));
  });

  const total = requests.reduce((a, b) => a + b, 0);
  const totalCached = cached.reduce((a, b) => a + b, 0);
  const bw = bandwidthMb.reduce((a, b) => a + b, 0) / 1024;
  const thr = threats.reduce((a, b) => a + b, 0);
  const drift = 1 + noise(zone + range, 7) * 0.12;
  return {
    range,
    bucketLabel: label,
    labels: ts.map((t) => iso(t)),
    requests,
    cached,
    bandwidthMb,
    threats,
    status: [
      { code: '200', count: Math.round(total * 0.83) },
      { code: '304', count: Math.round(total * 0.09) },
      { code: '301', count: Math.round(total * 0.03) },
      { code: '404', count: Math.round(total * 0.032) },
      { code: '403', count: Math.round(thr * 0.9) },
      { code: '502', count: Math.round(total * 0.0021) },
      { code: '504', count: Math.round(total * 0.0006) }
    ],
    countries: COUNTRIES.map(([code, name, share]) => ({ code, name, requests: Math.round(total * share) })),
    paths: PATHS.map((p, i) => ({
      path: p,
      requests: Math.round(total * [0.21, 0.18, 0.12, 0.08, 0.14, 0.11, 0.07, 0.05, 0.004, 0.002][i]!),
      p95ms: [42, 88, 61, 140, 12, 9, 22, 6, 31, 18][i]!
    })),
    totals: {
      requests: total,
      cachedPct: total ? round((totalCached / total) * 100, 1) : 0,
      bandwidthGb: round(bw, 2),
      threats: thr,
      uniqueVisitors: Math.round(total * 0.041),
      prev: {
        requests: Math.round(total / drift),
        bandwidthGb: round(bw / (drift * 0.97), 2),
        threats: Math.round(thr * 1.35),
        uniqueVisitors: Math.round((total * 0.041) / (drift * 1.02))
      }
    }
  };
}

const RULES = [
  ['WAF', 'SQLi in query string'],
  ['WAF', 'Path traversal attempt'],
  ['Bot fight', 'Definitely automated'],
  ['Rate limit', '/auth/login > 10 req/min'],
  ['Firewall rule', 'Block /wp-* and /.env'],
  ['IP access', 'Allow home WAN'],
  ['Firewall rule', 'Challenge outside DACH']
] as const;
const ACTIONS: Record<string, SecurityEvent['action']> = {
  'SQLi in query string': 'block',
  'Path traversal attempt': 'block',
  'Definitely automated': 'managed_challenge',
  '/auth/login > 10 req/min': 'block',
  'Block /wp-* and /.env': 'block',
  'Allow home WAN': 'allow',
  'Challenge outside DACH': 'challenge'
};
// A few noisy sources make up most events, like on a real zone.
const SOURCES = ['45.155.205.233', '185.220.101.47', '193.32.162.18', '91.240.118.172', '64.62.197.12', '138.68.144.227', '20.171.207.88', '94.217.91.120', '103.149.27.61', '5.188.10.176', '47.98.214.3', '162.142.125.9'];
const UAS = ['curl/8.5.0', 'python-requests/2.31', 'Mozilla/5.0 (X11; Linux x86_64)', 'Go-http-client/1.1', 'zgrab/0.x', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4)'];

export function securityEvents(zone: string, range: TimeRange): SecurityEvent[] {
  findZone(zone);
  const { ms } = RANGES[range];
  const count = Math.min(80, Math.round(ms / (4 * MIN)) + 12);
  const out: SecurityEvent[] = [];
  for (let i = 0; i < count; i++) {
    const n = noise(zone + 'sec', i);
    const r = RULES[Math.floor(Math.abs(n) * RULES.length) % RULES.length]!;
    const c = COUNTRIES[Math.floor(Math.abs(noise(zone + 'cc', i)) * COUNTRIES.length) % COUNTRIES.length]!;
    const path = r[1].includes('wp') ? pick(['/wp-login.php', '/.env', '/wp-admin/']) : r[0] === 'Rate limit' ? '/auth/login' : pick(PATHS);
    out.push({
      id: `${zone}-${i}`,
      time: iso(Date.now() - ((i + Math.abs(n)) * ms) / count),
      action: ACTIONS[r[1]]!,
      rule: r[1],
      source: r[0],
      country: c[0],
      ip: SOURCES[Math.floor(Math.abs(noise(zone + 'ip', i)) * Math.abs(noise(zone + 'ip2', i)) * SOURCES.length) % SOURCES.length]!,
      method: r[0] === 'Rate limit' ? 'POST' : 'GET',
      host: pick(['auth', 'keto', 'grafana', 'www']) + '.' + zone,
      path,
      ua: UAS[Math.floor(Math.abs(noise(zone + 'ua', i)) * UAS.length) % UAS.length]!
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Metrics (Grafana-like)                                              */
/* ------------------------------------------------------------------ */

export function metrics(site: SiteId, range: TimeRange): MetricsResponse {
  const { bucket, label, ms } = RANGES[range];
  const ts = buckets(range);
  const k = site + range.length;
  const big = site === 'fra-01' ? 1 : 0.3;
  const site_ = SITES.find((s) => s.id === site)!;
  const prevShift = range === '30d' ? 30 * DAY : range === '7d' ? 7 * DAY : DAY;
  const cpu = (t: number) => (18 + 30 * diurnal(t, 21)) * (site === 'fra-01' ? 1 : 0.6);
  const cpuSys = (t: number) => (6 + 10 * diurnal(t, 20)) * (site === 'fra-01' ? 1 : 0.55);
  const gpu = (t: number) => (4 + 58 * Math.pow(diurnal(t, 21), 3)) * (site === 'fra-01' ? 1 : 0.4);
  const rx = (t: number) => (75 + 510 * diurnal(t, 21)) * big;
  const tx = (t: number) => (35 + 160 * diurnal(t, 14)) * big;
  const req = (t: number) => (140 + 620 * diurnal(t, 20)) * big;
  const lat = (t: number) => 18 + 14 * diurnal(t, 20);

  const prevTs = ts.map((t) => t - ms);
  const ann = S.annotations
    .filter((a) => a.site === site && a.t >= Date.now() - ms)
    .map((a) => ({ at: Math.round((a.t - (ts[0] ?? 0)) / bucket), label: a.label }))
    .filter((a) => a.at >= 0 && a.at < ts.length);

  return {
    range,
    bucketLabel: label,
    labels: ts.map((t) => iso(t)),
    cpu: [
      { name: 'CPU user', unit: '%', data: series(k + 'cpu', ts, bucket, cpu, 0.14) },
      { name: 'CPU system', unit: '%', data: series(k + 'sys', ts, bucket, cpuSys, 0.16) },
      { name: 'GPU compute', unit: '%', data: series(k + 'gpu', ts, bucket, gpu, 0.22) },
      { name: 'Previous period', unit: '%', muted: true, data: series(k + 'cpu', ts.map((t) => t - prevShift), bucket, cpu, 0.12) }
    ],
    wan: [
      { name: 'Download', unit: 'Mbps', data: series(k + 'rx', ts, bucket, rx, 0.22).map((v) => Math.min(v, site_.wan.downMbps)) },
      { name: 'Upload', unit: 'Mbps', data: series(k + 'tx', ts, bucket, tx, 0.25).map((v) => Math.min(v, site_.wan.upMbps)) }
    ],
    requests: [{ name: 'Requests', unit: 'req/min', data: series(k + 'req', ts, bucket, req, 0.16) }],
    latency: [
      { name: 'p50', unit: 'ms', data: series(k + 'p50', ts, bucket, lat, 0.08) },
      { name: 'p95', unit: 'ms', data: series(k + 'p95', ts, bucket, (t) => lat(t) * 2.9, 0.18) },
      { name: 'p99', unit: 'ms', data: series(k + 'p99', ts, bucket, (t) => lat(t) * 4.4, 0.22) }
    ],
    annotations: ann,
    // Means over the same window one period earlier, for "vs previous day" deltas.
    previous: {
      wan: mean(series(k + 'rx', prevTs, bucket, rx, 0.22)),
      cpu: mean(series(k + 'cpu', prevTs, bucket, cpu, 0.14)),
      p95: mean(series(k + 'p95', prevTs, bucket, (t) => lat(t) * 2.9, 0.18))
    }
  };
}

function mean(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

/* ------------------------------------------------------------------ */
/* Alerts                                                              */
/* ------------------------------------------------------------------ */

function ruleCondition(id: string, site: SiteId): { active: boolean; value: string | null; forTicks: number } {
  const hosts = S.hosts.filter((h) => h.site === site);
  const devices = S.devices.filter((d) => d.site === site);
  switch (id) {
    case 'host-down': {
      const down = hosts.filter((h) => h.state === 'Failed');
      return { active: down.length > 0, value: down.map((h) => h.name).join(', ') || null, forTicks: 0 };
    }
    case 'host-degraded': {
      const deg = hosts.filter((h) => h.state === 'Degraded');
      return { active: deg.length > 0, value: deg.map((h) => h.name).join(', ') || null, forTicks: 3 };
    }
    case 'host-cpu': {
      const hot = hosts.filter((h) => h.cpu > 80);
      return { active: hot.length > 0, value: hot.map((h) => `${h.name} ${h.cpu} %`).join(', ') || null, forTicks: 4 };
    }
    case 'etcd-lag': {
      const m = hosts.find((h) => h.name === 'mgmt-02');
      const active = m?.state === 'Degraded';
      return { active, value: active ? '3 revisions' : null, forTicks: 0 };
    }
    case 'device-offline': {
      const off = devices.filter((d) => d.state === 'offline');
      return { active: off.length > 0, value: off.map((d) => d.name).join(', ') || null, forTicks: 0 };
    }
    case 'firmware': {
      const old = devices.filter((d) => d.firmware !== d.firmwareLatest);
      return { active: old.length > 0, value: old.length ? (old.length === 1 ? old[0]!.name : `${old.length} devices`) : null, forTicks: 0 };
    }
    case 'wan-saturation':
      return { active: false, value: null, forTicks: 0 };
    case 'cert-expiry':
      return { active: true, value: '12 d left', forTicks: 2 };
    case 'tunnel-degraded':
      return { active: true, value: '1 connector', forTicks: 0 };
    case 'backup-age':
      return { active: false, value: null, forTicks: 0 };
    default:
      return { active: false, value: null, forTicks: 0 };
  }
}

function setRuleState(rt: RuleRuntime, next: AlertState): void {
  const r = rt.rule;
  if (r.state === next) return;
  r.history = [{ time: iso(), from: r.state, to: next }, ...r.history].slice(0, 20);
  r.state = next;
  if (next === 'firing' && !r.activeSince) r.activeSince = iso();
  if (next === 'normal') r.activeSince = null;
  if (next === 'firing') log(r.severity === 'critical' ? 'error' : 'warn', 'alertmanager', `[FIRING] ${r.name}: ${r.value ?? r.summary}`, r.site);
  if (next === 'normal') log('info', 'alertmanager', `[RESOLVED] ${r.name}`, r.site);
}

function evaluateAlerts(): void {
  for (const rt of S.rules) {
    const r = rt.rule;
    const before = JSON.stringify([r.state, r.value]);
    const { active, value, forTicks } = ruleCondition(r.id, r.site);
    r.lastEval = iso();
    r.value = value;
    rt.activeTicks = active ? rt.activeTicks + 1 : 0;
    if (r.silencedUntil && Date.parse(r.silencedUntil) < Date.now()) r.silencedUntil = null;
    if (r.silencedUntil && active) setRuleState(rt, 'silenced');
    else if (!active) setRuleState(rt, 'normal');
    else if (rt.activeTicks > forTicks) setRuleState(rt, 'firing');
    else setRuleState(rt, 'pending');
    if (JSON.stringify([r.state, r.value]) !== before) emit('alert', r);
  }
}

export function silenceAlert(id: string, minutes: number | null): AlertRule {
  const rt = S.rules.find((x) => x.rule.id === id);
  if (!rt) throw new ApiError(404, `rule ${id} not found`);
  rt.rule.silencedUntil = minutes ? iso(Date.now() + minutes * MIN) : null;
  log('info', 'alertmanager', minutes ? `silenced ${rt.rule.name} for ${minutes} min` : `expired silence on ${rt.rule.name}`, rt.rule.site);
  evaluateAlerts();
  emit('alert', rt.rule);
  return rt.rule;
}

/** Settle the seeded alerts as if the lab had been running for a while. */
function settleAlerts(): void {
  for (let i = 0; i < 4; i++) evaluateAlerts();
  for (const rt of S.rules) {
    if (rt.rule.state === 'firing') {
      const since = Date.now() - (20 + rt.rule.id.length * 3) * MIN;
      rt.rule.activeSince = iso(since);
      rt.rule.history = [
        { time: iso(since), from: 'pending', to: 'firing' },
        { time: iso(since - 2 * MIN), from: 'normal', to: 'pending' }
      ];
    }
  }
}
settleAlerts();

/* ------------------------------------------------------------------ */
/* Live tick                                                           */
/* ------------------------------------------------------------------ */

const LOG_POOL: [LogEntry['level'], string, () => string][] = [
  ['info', 'traefik', () => `GET keto.unyct.com${pick(['/api/v1/workspaces', '/api/v1/session', '/ws/stream'])} 200 ${Math.round(8 + Math.random() * 60)}ms`],
  ['info', 'traefik', () => `POST auth.unyct.com/application/o/token/ 200 ${Math.round(20 + Math.random() * 90)}ms`],
  ['debug', 'metrics-exporter', () => `scraped 214 targets in ${Math.round(300 + Math.random() * 500)}ms`],
  ['info', 'gw-fra-01', () => `dhcp: lease ${pick(['10.10.1.43', '10.10.1.52', '10.10.30.41'])} renewed`],
  ['info', 'keto-operator', () => `reconciled workspace ws-${Math.floor(Math.random() * 900 + 100).toString(16)}a`],
  ['warn', 'traefik', () => `GET www.unyct.com/wp-login.php 403 blocked by edge rule`],
  ['debug', 'homemanager', () => `zigbee: ${pick(['hall', 'office', 'kitchen'])} temperature ${(19 + Math.random() * 3).toFixed(1)} °C`],
  ['info', 'pbs-01', () => `verify job finished: ${Math.floor(Math.random() * 4 + 1)} snapshots ok`],
  ['warn', 'ap-living', () => `client vacuum roamed, RSSI ${-78 - Math.floor(Math.random() * 6)} dBm`]
];

backfillLogs();

function tick(): void {
  const now = Date.now();
  for (const h of S.hosts) {
    if (h.state === 'Running' || h.state === 'Degraded') {
      const target = h.state === 'Degraded' ? 72 : 10 + 40 * diurnal(now, 21) * (h.role === 'gpu' ? 1.3 : 0.8);
      h.cpu = Math.round(clamp(h.cpu + (target - h.cpu) * 0.15 + (Math.random() * 8 - 4), 1, 99));
      h.memUsed = round(clamp(h.memUsed + (Math.random() * 0.2 - 0.1), 0.2, h.memMax * 0.97), 1);
    }
  }
  for (const c of S.clients) {
    if (c.blocked) continue;
    const base = c.type === 'tv' ? 18 : c.type === 'desktop' || c.type === 'laptop' ? 6 : c.type === 'console' ? 9 : 0.2;
    c.rxMbps = round(Math.max(0, base * (0.3 + Math.random() * 1.4)), 1);
    c.txMbps = round(Math.max(0, (c.name.startsWith('cam') ? 4 : base / 6) * (0.4 + Math.random())), 1);
    if (c.signal !== undefined) c.signal = Math.round(clamp(c.signal + (Math.random() * 4 - 2), -88, -38));
    c.rxTotalGb = round(c.rxTotalGb + c.rxMbps / 8 / 1024 * 2, 2);
    c.txTotalGb = round(c.txTotalGb + c.txMbps / 8 / 1024 * 2, 2);
  }
  const wan: Record<SiteId, { rx: number; tx: number }> = { 'fra-01': { rx: 0, tx: 0 }, 'lab-01': { rx: 0, tx: 0 } };
  for (const d of S.devices) {
    if (d.state !== 'online') {
      d.rxMbps = 0;
      d.txMbps = 0;
      continue;
    }
    const kids = S.clients.filter((c) => c.via === d.id && !c.blocked);
    const hostLoad = d.kind !== 'ap' ? S.hosts.filter((h) => h.site === d.site).reduce((a, h) => a + h.cpu, 0) * 0.8 : 0;
    d.rxMbps = round(kids.reduce((a, c) => a + c.rxMbps, 0) + hostLoad * (d.kind === 'gateway' ? 1.4 : 1), 1);
    d.txMbps = round(kids.reduce((a, c) => a + c.txMbps, 0) + hostLoad * 0.4, 1);
    d.cpu = Math.round(clamp(d.cpu + (Math.random() * 6 - 3), 3, 70));
    for (const p of d.ports) {
      if (!p.up) continue;
      const peer = S.clients.find((c) => c.mac === p.peer);
      p.rxMbps = round(peer ? peer.txMbps : Math.random() * (p.speed / 40), 1);
      p.txMbps = round(peer ? peer.rxMbps : Math.random() * (p.speed / 25), 1);
    }
    if (d.kind === 'gateway') wan[d.site] = { rx: d.rxMbps, tx: d.txMbps };
  }

  emit('tick', {
    time: iso(now),
    hosts: S.hosts.map((h) => ({ id: h.id, cpu: h.cpu, memUsed: h.memUsed })),
    devices: S.devices.map((d) => ({ id: d.id, rxMbps: d.rxMbps, txMbps: d.txMbps, cpu: d.cpu })),
    clients: S.clients.map((c) => ({ mac: c.mac, rxMbps: c.rxMbps, txMbps: c.txMbps, signal: c.signal })),
    wan: { site: 'fra-01', ...wan['fra-01'] }
  });

  if (Math.random() < 0.45) {
    const [level, source, msg] = pick(LOG_POOL);
    log(level, source, msg());
  }
  evaluateAlerts();
}

let timer: ReturnType<typeof setInterval> | null = null;

export function start(): void {
  if (timer) return;
  tick();
  timer = setInterval(() => {
    if (S.settings.liveTicks) tick();
  }, 2000);
}

export function stop(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
