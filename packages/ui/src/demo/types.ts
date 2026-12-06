// Shared wire types between the mock API server (mock/) and the demo app.
// Pure TypeScript: no Svelte, no $lib imports, so Node can load it too.

export type Tone = 'success' | 'warning' | 'danger' | 'info';

export type SiteId = 'fra-01' | 'lab-01';

export interface Site {
  id: SiteId;
  name: string;
  location: string;
  wan: { isp: string; ip: string; downMbps: number; upMbps: number };
}

export interface ActivityEvent {
  time: string; // ISO
  title: string;
  actor?: string;
  detail?: string;
  tone?: Tone;
}

/* ---------- Compute ---------- */

export type HostState =
  | 'Running'
  | 'Degraded'
  | 'Stopped'
  | 'Failed'
  | 'Booting'
  | 'Stopping'
  | 'Reconciling';

export interface Host {
  id: number;
  site: SiteId;
  name: string;
  kind: 'VM' | 'CT' | 'K8s';
  role: 'cluster' | 'gpu' | 'server' | 'nas' | 'firewall' | 'cloud';
  node: string;
  ip: string;
  cores: number;
  cpu: number;
  memUsed: number;
  memMax: number;
  diskUsed: number;
  diskMax: number;
  bootedAt: string | null; // ISO, null when off
  state: HostState;
  tags: string[];
  facts: string;
  uplink: string; // device id + port, e.g. "sw-core-01:9"
  events: ActivityEvent[];
}

/* ---------- Network (UniFi-like) ---------- */

export type DeviceKind = 'gateway' | 'switch' | 'ap';
export type DeviceState = 'online' | 'offline' | 'updating' | 'restarting' | 'adopting';

export interface SwitchPort {
  idx: number;
  name: string;
  up: boolean;
  speed: 0 | 100 | 1000 | 2500 | 10000;
  poe: number | null; // watts drawn, null when port has no PoE
  vlan: string;
  peer: string | null; // device id, host name or client mac
  rxMbps: number;
  txMbps: number;
}

export interface Device {
  id: string;
  site: SiteId;
  name: string;
  kind: DeviceKind;
  model: string;
  mac: string;
  ip: string;
  firmware: string;
  firmwareLatest: string;
  state: DeviceState;
  bootedAt: string | null;
  cpu: number;
  mem: number;
  tempC: number | null;
  uplink: string | null; // "deviceId:port"
  rxMbps: number;
  txMbps: number;
  ports: SwitchPort[];
  radios?: { band: '2.4 GHz' | '5 GHz' | '6 GHz'; channel: number; widthMhz: number; util: number }[];
  events: ActivityEvent[];
}

export interface Network {
  id: string;
  site: SiteId;
  name: string;
  vlan: number;
  subnet: string;
  purpose: 'management' | 'servers' | 'iot' | 'guest' | 'corporate';
  dhcp: { start: string; end: string; leases: number; size: number };
}

export interface Client {
  mac: string;
  site: SiteId;
  name: string;
  vendor: string;
  type: 'laptop' | 'phone' | 'tv' | 'iot' | 'desktop' | 'server' | 'console' | 'tablet';
  ip: string;
  network: string; // network id
  wired: boolean;
  via: string; // device id
  port?: number; // switch port when wired
  ssid?: string;
  band?: '2.4 GHz' | '5 GHz' | '6 GHz';
  signal?: number; // dBm
  rxMbps: number;
  txMbps: number;
  rxTotalGb: number;
  txTotalGb: number;
  connectedAt: string;
  blocked: boolean;
}

/* ---------- Edge (Cloudflare-like) ---------- */

export interface Zone {
  id: string;
  name: string;
  plan: 'Free' | 'Pro' | 'Business';
  status: 'active' | 'pending';
  nameservers: string[];
  settings: ZoneSettings;
}

export interface ZoneSettings {
  sslMode: 'off' | 'flexible' | 'full' | 'strict';
  alwaysHttps: boolean;
  minTls: '1.0' | '1.2' | '1.3';
  underAttack: boolean;
  botFight: boolean;
  cacheLevel: 'basic' | 'standard' | 'aggressive';
  browserTtl: number; // seconds
  developmentMode: boolean;
}

export type DnsType = 'A' | 'AAAA' | 'CNAME' | 'TXT' | 'MX' | 'SRV';

export interface DnsRecord {
  id: string;
  zone: string;
  type: DnsType;
  name: string;
  content: string;
  proxied: boolean;
  ttl: number; // 1 = auto
  priority?: number;
  comment?: string;
  modifiedAt: string;
}

export interface Tunnel {
  id: string;
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  connectors: number;
  routes: { hostname: string; service: string }[];
}

export interface SecurityEvent {
  id: string;
  time: string;
  action: 'block' | 'challenge' | 'managed_challenge' | 'log' | 'allow';
  rule: string;
  source: 'WAF' | 'Rate limit' | 'Bot fight' | 'IP access' | 'Firewall rule';
  country: string;
  ip: string;
  method: string;
  host: string;
  path: string;
  ua: string;
}

export interface TrafficSummary {
  range: TimeRange;
  bucketLabel: string;
  labels: string[]; // ISO timestamps per bucket
  requests: number[];
  cached: number[];
  bandwidthMb: number[];
  threats: number[];
  status: { code: string; count: number }[];
  countries: { code: string; name: string; requests: number }[];
  paths: { path: string; requests: number; p95ms: number }[];
  totals: {
    requests: number;
    cachedPct: number;
    bandwidthGb: number;
    threats: number;
    uniqueVisitors: number;
    prev: { requests: number; bandwidthGb: number; threats: number; uniqueVisitors: number };
  };
}

/* ---------- Observe (Grafana-like) ---------- */

export type TimeRange = '15m' | '1h' | '6h' | '24h' | '7d' | '30d';

export interface MetricSeries {
  name: string;
  unit: string;
  data: number[];
  muted?: boolean;
}

export interface MetricsResponse {
  range: TimeRange;
  bucketLabel: string;
  labels: string[]; // ISO
  cpu: MetricSeries[];
  wan: MetricSeries[];
  requests: MetricSeries[];
  latency: MetricSeries[];
  annotations: { at: number; label: string }[];
  /** Means over the previous period (same length, directly before), for deltas. */
  previous: { wan: number; cpu: number; p95: number };
}

export type AlertState = 'firing' | 'pending' | 'normal' | 'silenced';

export interface AlertRule {
  id: string;
  site: SiteId;
  name: string;
  folder: string;
  severity: 'critical' | 'warning' | 'info';
  state: AlertState;
  expr: string;
  forDuration: string;
  summary: string;
  labels: Record<string, string>;
  activeSince: string | null;
  lastEval: string;
  value: string | null;
  silencedUntil: string | null;
  history: { time: string; from: AlertState; to: AlertState }[];
}

export interface LogEntry {
  id: number;
  time: string; // ISO
  level: 'debug' | 'info' | 'warn' | 'error';
  source: string;
  site: SiteId;
  msg: string;
}

export interface Snapshot {
  serverTime: string;
  sites: Site[];
  hosts: Host[];
  devices: Device[];
  networks: Network[];
  clients: Client[];
  zones: Zone[];
  alerts: AlertRule[];
  logs: LogEntry[];
  tunnels: Tunnel[];
  settings: { faultApi: boolean; liveTicks: boolean };
}

/** Server-sent event payloads, keyed by event name. */
export interface StreamEvents {
  host: Host;
  'host:removed': { id: number };
  device: Device;
  client: Client;
  alert: AlertRule;
  log: LogEntry;
  tick: {
    time: string;
    hosts: { id: number; cpu: number; memUsed: number }[];
    devices: { id: string; rxMbps: number; txMbps: number; cpu: number }[];
    clients: { mac: string; rxMbps: number; txMbps: number; signal?: number }[];
    wan: { site: SiteId; rx: number; tx: number };
  };
  notice: { title: string; description?: string; tone?: Tone };
  reset: Record<string, never>;
}
