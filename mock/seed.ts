import type {
  AlertRule,
  Client,
  Device,
  DnsRecord,
  Host,
  Network,
  Site,
  SwitchPort,
  Tunnel,
  Zone
} from '../src/demo/types.ts';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const ago = (ms: number): string => new Date(Date.now() - ms).toISOString();

export const SITES: Site[] = [
  {
    id: 'fra-01',
    name: 'fra-01',
    location: 'Rack, Frankfurt',
    wan: { isp: 'Deutsche Glasfaser', ip: '185.42.117.9', downMbps: 1000, upMbps: 500 }
  },
  {
    id: 'lab-01',
    name: 'lab-01',
    location: 'Office lab',
    wan: { isp: 'Vodafone Cable', ip: '91.64.12.200', downMbps: 250, upMbps: 50 }
  }
];

function host(h: Omit<Host, 'events' | 'site' | 'cores'> & Partial<Pick<Host, 'events' | 'site' | 'cores'>>): Host {
  return { site: 'fra-01', cores: 4, events: [], ...h };
}

export function seedHosts(): Host[] {
  return [
    host({
      id: 1001, name: 'mgmt-01', kind: 'VM', role: 'cluster', node: 'pve-01', ip: '10.10.20.11',
      cpu: 18, memUsed: 7.4, memMax: 16, diskUsed: 42, diskMax: 128, bootedAt: ago(41 * DAY + 8 * HOUR + 13 * MIN),
      state: 'Running', tags: ['control-plane', 'etcd'], facts: 'Debian 13 · RKE2 leader', uplink: 'pve-01',
      events: [
        { time: ago(3 * HOUR), title: 'Snapshot verified', actor: 'pbs-01', tone: 'success' },
        { time: ago(14 * HOUR), title: 'Backed up', actor: 'pbs-01', detail: '38 GB', tone: 'success' }
      ]
    }),
    host({
      id: 1002, name: 'mgmt-02', kind: 'VM', role: 'cluster', node: 'pve-02', ip: '10.10.20.12',
      cpu: 64, memUsed: 11.2, memMax: 16, diskUsed: 71, diskMax: 128, bootedAt: ago(2 * HOUR),
      state: 'Degraded', tags: ['control-plane', 'etcd'], facts: 'etcd 3 revisions behind leader', uplink: 'pve-02',
      events: [
        { time: ago(18 * MIN), title: 'etcd fell behind', detail: '3 revisions', tone: 'warning' },
        { time: ago(2 * HOUR), title: 'Restarted', actor: 'elia', tone: 'success' }
      ]
    }),
    host({
      id: 1003, name: 'kairos', kind: 'CT', role: 'firewall', node: 'pve-01', ip: '10.10.20.31', cores: 2,
      cpu: 9, memUsed: 3.1, memMax: 8, diskUsed: 18, diskMax: 64, bootedAt: ago(12 * DAY + 15 * HOUR + 26 * MIN),
      state: 'Running', tags: ['auth', 'edge'], facts: 'Authentik outpost · WireGuard', uplink: 'pve-01',
      events: [{ time: ago(2 * HOUR), title: 'Certificate renewed', actor: 'cert-manager', tone: 'success' }]
    }),
    host({
      id: 1004, name: 'k8s-gpu-01', kind: 'K8s', role: 'gpu', node: 'pve-02', ip: '10.10.20.41', cores: 16,
      cpu: 42, memUsed: 24.6, memMax: 32, diskUsed: 140, diskMax: 256, bootedAt: ago(19 * DAY + 22 * HOUR + 39 * MIN),
      state: 'Running', tags: ['keto', 'gpu'], facts: 'RTX 4090 · Selkies 2.x', uplink: 'pve-02',
      events: [{ time: ago(4 * HOUR), title: 'Workspace ws-901a attached', actor: 'keto-proxy', tone: 'info' }]
    }),
    host({
      id: 1005, name: 'halcyon-01', kind: 'K8s', role: 'server', node: 'pve-02', ip: '10.10.20.52', cores: 8,
      cpu: 31, memUsed: 10.8, memMax: 16, diskUsed: 88, diskMax: 200, bootedAt: ago(9 * DAY + 6 * HOUR + 52 * MIN),
      state: 'Running', tags: ['halcyon', 'gaming'], facts: '3 game pods active', uplink: 'pve-02',
      events: [{ time: ago(5 * HOUR), title: 'Scaled server pool', actor: 'halcyon-operator', tone: 'info' }]
    }),
    host({
      id: 1006, name: 'nas-01', kind: 'VM', role: 'nas', node: 'pve-01', ip: '10.10.20.60',
      cpu: 14, memUsed: 12.0, memMax: 16, diskUsed: 620, diskMax: 1000, bootedAt: ago(63 * DAY + 13 * HOUR + 6 * MIN),
      state: 'Running', tags: ['storage', 'pbs'], facts: 'ZFS mirror · NFS for Longhorn', uplink: 'pve-01',
      events: [{ time: ago(18 * HOUR), title: 'ZFS scrub completed', detail: '0 errors', tone: 'success' }]
    }),
    host({
      id: 1007, name: 'homemanager', kind: 'K8s', role: 'server', node: 'pve-01', ip: '10.10.20.71', cores: 2,
      cpu: 7, memUsed: 1.9, memMax: 4, diskUsed: 12, diskMax: 32, bootedAt: ago(27 * DAY + 20 * HOUR + 19 * MIN),
      state: 'Running', tags: ['iot', 'surrealdb'], facts: 'Zigbee2MQTT · SurrealDB', uplink: 'pve-01',
      events: [{ time: ago(9 * MIN), title: 'Live query synced', tone: 'info' }]
    }),
    host({
      id: 1008, name: 'autoland', kind: 'K8s', role: 'cloud', node: 'pve-01', ip: '10.10.20.80', cores: 1,
      cpu: 4, memUsed: 0.8, memMax: 2, diskUsed: 4, diskMax: 16, bootedAt: ago(41 * DAY + 4 * HOUR + 32 * MIN),
      state: 'Running', tags: ['edge', 'auth'], facts: 'Jump service · app manifest', uplink: 'pve-01',
      events: [{ time: ago(14 * MIN), title: 'Manifest cache refreshed', tone: 'info' }]
    }),
    host({
      id: 1012, name: 'hydrodactyl', kind: 'VM', role: 'server', node: 'pve-02', ip: '10.10.30.12',
      cpu: 0, memUsed: 0, memMax: 8, diskUsed: 24, diskMax: 64, bootedAt: null,
      state: 'Stopped', tags: ['staging'], facts: 'Standby runner, powered off', uplink: 'pve-02',
      events: [{ time: ago(11 * HOUR), title: 'Powered off cleanly', actor: 'elia', tone: 'info' }]
    }),
    host({
      id: 1013, name: 'elytra-01', kind: 'VM', role: 'server', node: 'pve-02', ip: '10.10.30.13',
      cpu: 0, memUsed: 0, memMax: 12, diskUsed: 38, diskMax: 64, bootedAt: null,
      state: 'Failed', tags: ['staging', 'edge'], facts: 'veth0 carrier lost on vmbr2', uplink: 'pve-02',
      events: [{ time: ago(22 * MIN), title: 'veth0 carrier lost', detail: 'bridge vmbr2', tone: 'danger' }]
    }),
    // lab-01
    host({
      id: 2001, site: 'lab-01', name: 'k3s-dev-01', kind: 'K8s', role: 'cluster', node: 'lab-01', ip: '10.20.10.11',
      cpu: 24, memUsed: 4.8, memMax: 16, diskUsed: 32, diskMax: 128, bootedAt: ago(6 * DAY + 11 * HOUR + 45 * MIN),
      state: 'Running', tags: ['control-plane', 'staging'], facts: 'k3s v1.32 · single node', uplink: 'lab-01',
      events: [{ time: ago(6 * HOUR), title: 'Helm upgrade keto', actor: 'elia', tone: 'success' }]
    }),
    host({
      id: 2002, site: 'lab-01', name: 'keto-preview', kind: 'K8s', role: 'gpu', node: 'lab-01', ip: '10.20.10.22',
      cpu: 18, memUsed: 6.2, memMax: 16, diskUsed: 48, diskMax: 128, bootedAt: ago(3 * DAY + 18 * HOUR + 58 * MIN),
      state: 'Running', tags: ['keto', 'staging'], facts: 'Selkies 2.x PR preview', uplink: 'lab-01',
      events: [{ time: ago(8 * HOUR), title: 'Image prepulled', tone: 'info' }]
    }),
    host({
      id: 2003, site: 'lab-01', name: 'postgres-dev', kind: 'CT', role: 'nas', node: 'lab-01', ip: '10.20.10.30', cores: 2,
      cpu: 6, memUsed: 1.4, memMax: 8, diskUsed: 14, diskMax: 64, bootedAt: ago(6 * DAY + 2 * HOUR + 12 * MIN),
      state: 'Running', tags: ['storage', 'staging'], facts: 'PostgreSQL 17', uplink: 'lab-01',
      events: [{ time: ago(12 * HOUR), title: 'Applied 004_sessions.sql', tone: 'success' }]
    })
  ];
}

function ports(
  count: number,
  speed: SwitchPort['speed'],
  poe: boolean,
  assign: Record<number, Partial<SwitchPort>>
): SwitchPort[] {
  return Array.from({ length: count }, (_, i) => {
    const idx = i + 1;
    const a = assign[idx];
    return {
      idx,
      name: a?.name ?? `Port ${idx}`,
      up: Boolean(a?.peer) || Boolean(a?.up),
      speed: a ? (a.speed ?? speed) : 0,
      poe: poe ? (a?.poe ?? 0) : null,
      vlan: a?.vlan ?? 'servers',
      peer: a?.peer ?? null,
      rxMbps: 0,
      txMbps: 0,
      ...(a ?? {})
    } satisfies SwitchPort;
  });
}

export function seedDevices(): Device[] {
  return [
    {
      id: 'gw-fra-01', site: 'fra-01', name: 'gw-fra-01', kind: 'gateway', model: 'Gateway Pro 8',
      mac: '74:ac:b9:10:01:01', ip: '10.10.0.1', firmware: '4.1.13', firmwareLatest: '4.1.13',
      state: 'online', bootedAt: ago(34 * DAY + 9 * HOUR + 25 * MIN), cpu: 22, mem: 41, tempC: 54, uplink: null,
      rxMbps: 0, txMbps: 0,
      ports: ports(8, 1000, false, {
        1: { name: 'WAN 1', speed: 10000, vlan: 'wan', peer: 'internet' },
        2: { name: 'LAN uplink', speed: 10000, vlan: 'trunk', peer: 'sw-agg-01' },
        8: { name: 'OOB', speed: 1000, vlan: 'management', up: true }
      }),
      events: [
        { time: ago(34 * DAY + 16 * HOUR + 38 * MIN), title: 'Firmware 4.1.13 installed', actor: 'elia', tone: 'success' },
        { time: ago(3 * DAY + 23 * HOUR + 51 * MIN), title: 'WAN failover test', detail: '42 s on LTE', tone: 'info' }
      ]
    },
    {
      id: 'sw-agg-01', site: 'fra-01', name: 'sw-agg-01', kind: 'switch', model: 'Switch Aggregation 8',
      mac: '74:ac:b9:10:02:01', ip: '10.10.0.2', firmware: '7.0.50', firmwareLatest: '7.1.26',
      state: 'online', bootedAt: ago(34 * DAY + 7 * HOUR + 5 * MIN), cpu: 9, mem: 38, tempC: 47, uplink: 'gw-fra-01:2',
      rxMbps: 0, txMbps: 0,
      ports: ports(8, 10000, false, {
        1: { name: 'gw-fra-01', vlan: 'trunk', peer: 'gw-fra-01' },
        2: { name: 'pve-01', vlan: 'trunk', peer: 'pve-01' },
        3: { name: 'pve-02', vlan: 'trunk', peer: 'pve-02' },
        4: { name: 'sw-core-01', vlan: 'trunk', peer: 'sw-core-01' },
        5: { name: 'pbs-01', vlan: 'servers', peer: 'pbs-01', speed: 2500 }
      }),
      events: [{ time: ago(2 * DAY + 14 * HOUR + 18 * MIN), title: 'Firmware 7.1.26 available', tone: 'info' }]
    },
    {
      id: 'sw-core-01', site: 'fra-01', name: 'sw-core-01', kind: 'switch', model: 'Switch 24 PoE',
      mac: '74:ac:b9:10:03:01', ip: '10.10.0.3', firmware: '7.1.26', firmwareLatest: '7.1.26',
      state: 'online', bootedAt: ago(19 * DAY + 21 * HOUR + 31 * MIN), cpu: 14, mem: 52, tempC: 51, uplink: 'sw-agg-01:4',
      rxMbps: 0, txMbps: 0,
      ports: ports(26, 1000, true, {
        1: { name: 'ap-office', vlan: 'trunk', peer: 'ap-office', poe: 9.8 },
        2: { name: 'ap-living', vlan: 'trunk', peer: 'ap-living', poe: 10.4 },
        3: { name: 'ap-garage', vlan: 'trunk', poe: 0, up: false },
        5: { name: 'ws-elia', vlan: 'corporate', peer: 'a4:bb:6d:22:10:01' },
        6: { name: 'printer', vlan: 'corporate', peer: '00:1b:a9:3c:44:02', speed: 100 },
        9: { name: 'zigbee-hub', vlan: 'iot', peer: 'dc:a6:32:71:0e:03', poe: 3.2, speed: 100 },
        11: { name: 'tv-living', vlan: 'iot', peer: '64:1c:ae:9a:21:04' },
        14: { name: 'cam-door', vlan: 'iot', peer: 'e0:63:da:88:31:05', poe: 5.6, speed: 100 },
        15: { name: 'cam-yard', vlan: 'iot', peer: 'e0:63:da:88:31:06', poe: 6.1, speed: 100 },
        25: { name: 'SFP+ uplink', vlan: 'trunk', peer: 'sw-agg-01', speed: 10000, poe: null },
        26: { name: 'SFP+ 2', vlan: 'trunk', poe: null }
      }),
      events: [{ time: ago(19 * DAY + 5 * HOUR + 44 * MIN), title: 'Restarted', actor: 'elia', tone: 'info' }]
    },
    {
      id: 'ap-office', site: 'fra-01', name: 'ap-office', kind: 'ap', model: 'AP 6 Pro',
      mac: '74:ac:b9:10:04:01', ip: '10.10.0.21', firmware: '6.6.77', firmwareLatest: '6.7.10',
      state: 'online', bootedAt: ago(12 * DAY + 12 * HOUR + 57 * MIN), cpu: 11, mem: 46, tempC: null, uplink: 'sw-core-01:1',
      rxMbps: 0, txMbps: 0, ports: [],
      radios: [
        { band: '2.4 GHz', channel: 6, widthMhz: 20, util: 31 },
        { band: '5 GHz', channel: 44, widthMhz: 80, util: 18 },
        { band: '6 GHz', channel: 37, widthMhz: 160, util: 6 }
      ],
      events: [{ time: ago(5 * HOUR), title: 'Channel changed', detail: '36 → 44 (DFS)', tone: 'info' }]
    },
    {
      id: 'ap-living', site: 'fra-01', name: 'ap-living', kind: 'ap', model: 'AP 6 Lite',
      mac: '74:ac:b9:10:04:02', ip: '10.10.0.22', firmware: '6.7.10', firmwareLatest: '6.7.10',
      state: 'online', bootedAt: ago(12 * DAY + 19 * HOUR + 11 * MIN), cpu: 8, mem: 39, tempC: null, uplink: 'sw-core-01:2',
      rxMbps: 0, txMbps: 0, ports: [],
      radios: [
        { band: '2.4 GHz', channel: 1, widthMhz: 20, util: 44 },
        { band: '5 GHz', channel: 100, widthMhz: 80, util: 23 }
      ],
      events: []
    },
    {
      id: 'ap-garage', site: 'fra-01', name: 'ap-garage', kind: 'ap', model: 'AP Mesh Outdoor',
      mac: '74:ac:b9:10:04:03', ip: '10.10.0.23', firmware: '6.6.77', firmwareLatest: '6.7.10',
      state: 'offline', bootedAt: null, cpu: 0, mem: 0, tempC: null, uplink: 'sw-core-01:3',
      rxMbps: 0, txMbps: 0, ports: [],
      radios: [
        { band: '2.4 GHz', channel: 11, widthMhz: 20, util: 0 },
        { band: '5 GHz', channel: 149, widthMhz: 40, util: 0 }
      ],
      events: [{ time: ago(47 * MIN), title: 'Disconnected', detail: 'PoE port 3 no link', tone: 'danger' }]
    },
    // lab-01
    {
      id: 'gw-lab-01', site: 'lab-01', name: 'gw-lab-01', kind: 'gateway', model: 'Gateway Lite',
      mac: '74:ac:b9:20:01:01', ip: '10.20.0.1', firmware: '4.1.13', firmwareLatest: '4.1.13',
      state: 'online', bootedAt: ago(8 * DAY + 3 * HOUR + 24 * MIN), cpu: 12, mem: 33, tempC: 49, uplink: null,
      rxMbps: 0, txMbps: 0,
      ports: ports(4, 1000, false, {
        1: { name: 'WAN', vlan: 'wan', peer: 'internet' },
        2: { name: 'LAN', vlan: 'trunk', peer: 'sw-lab-01' }
      }),
      events: []
    },
    {
      id: 'sw-lab-01', site: 'lab-01', name: 'sw-lab-01', kind: 'switch', model: 'Switch 8 PoE',
      mac: '74:ac:b9:20:02:01', ip: '10.20.0.2', firmware: '7.1.26', firmwareLatest: '7.1.26',
      state: 'online', bootedAt: ago(8 * DAY + 10 * HOUR + 37 * MIN), cpu: 6, mem: 29, tempC: 44, uplink: 'gw-lab-01:2',
      rxMbps: 0, txMbps: 0,
      ports: ports(8, 1000, true, {
        1: { name: 'gw-lab-01', vlan: 'trunk', peer: 'gw-lab-01', poe: null },
        2: { name: 'lab-01', vlan: 'servers', peer: 'lab-01' },
        3: { name: 'ap-lab-01', vlan: 'trunk', peer: 'ap-lab-01', poe: 8.9 }
      }),
      events: []
    },
    {
      id: 'ap-lab-01', site: 'lab-01', name: 'ap-lab-01', kind: 'ap', model: 'AP 6 Lite',
      mac: '74:ac:b9:20:04:01', ip: '10.20.0.21', firmware: '6.7.10', firmwareLatest: '6.7.10',
      state: 'online', bootedAt: ago(8 * DAY + 17 * HOUR + 50 * MIN), cpu: 7, mem: 35, tempC: null, uplink: 'sw-lab-01:3',
      rxMbps: 0, txMbps: 0, ports: [],
      radios: [
        { band: '2.4 GHz', channel: 6, widthMhz: 20, util: 12 },
        { band: '5 GHz', channel: 36, widthMhz: 80, util: 9 }
      ],
      events: []
    }
  ];
}

export function seedNetworks(): Network[] {
  return [
    { id: 'management', site: 'fra-01', name: 'Management', vlan: 10, subnet: '10.10.0.0/24', purpose: 'management', dhcp: { start: '10.10.0.100', end: '10.10.0.199', leases: 6, size: 100 } },
    { id: 'servers', site: 'fra-01', name: 'Servers', vlan: 20, subnet: '10.10.20.0/24', purpose: 'servers', dhcp: { start: '10.10.20.100', end: '10.10.20.199', leases: 4, size: 100 } },
    { id: 'corporate', site: 'fra-01', name: 'Home', vlan: 1, subnet: '10.10.1.0/24', purpose: 'corporate', dhcp: { start: '10.10.1.50', end: '10.10.1.250', leases: 11, size: 201 } },
    { id: 'iot', site: 'fra-01', name: 'IoT', vlan: 30, subnet: '10.10.30.0/24', purpose: 'iot', dhcp: { start: '10.10.30.50', end: '10.10.30.250', leases: 9, size: 201 } },
    { id: 'guest', site: 'fra-01', name: 'Guest', vlan: 40, subnet: '10.10.40.0/24', purpose: 'guest', dhcp: { start: '10.10.40.10', end: '10.10.40.250', leases: 2, size: 241 } },
    { id: 'lab-servers', site: 'lab-01', name: 'Lab', vlan: 1, subnet: '10.20.10.0/24', purpose: 'servers', dhcp: { start: '10.20.10.100', end: '10.20.10.199', leases: 5, size: 100 } }
  ];
}

type ClientSeed = Omit<Client, 'site' | 'rxMbps' | 'txMbps' | 'blocked' | 'connectedAt'> & {
  site?: Client['site'];
  connectedAgoMin: number;
};

export function seedClients(): Client[] {
  const raw: ClientSeed[] = [
    { mac: 'a4:bb:6d:22:10:01', name: 'ws-elia', vendor: 'ASRock', type: 'desktop', ip: '10.10.1.20', network: 'corporate', wired: true, via: 'sw-core-01', port: 5, rxTotalGb: 182.4, txTotalGb: 41.2, connectedAgoMin: 60 * 26 },
    { mac: '00:1b:a9:3c:44:02', name: 'printer-office', vendor: 'Brother', type: 'iot', ip: '10.10.1.31', network: 'corporate', wired: true, via: 'sw-core-01', port: 6, rxTotalGb: 0.2, txTotalGb: 0.1, connectedAgoMin: 60 * 24 * 19 },
    { mac: 'dc:a6:32:71:0e:03', name: 'zigbee-hub', vendor: 'Raspberry Pi', type: 'iot', ip: '10.10.30.5', network: 'iot', wired: true, via: 'sw-core-01', port: 9, rxTotalGb: 2.1, txTotalGb: 3.8, connectedAgoMin: 60 * 24 * 19 },
    { mac: '64:1c:ae:9a:21:04', name: 'tv-living', vendor: 'LG', type: 'tv', ip: '10.10.30.12', network: 'iot', wired: true, via: 'sw-core-01', port: 11, rxTotalGb: 311.0, txTotalGb: 4.4, connectedAgoMin: 60 * 5 },
    { mac: 'e0:63:da:88:31:05', name: 'cam-door', vendor: 'Reolink', type: 'iot', ip: '10.10.30.21', network: 'iot', wired: true, via: 'sw-core-01', port: 14, rxTotalGb: 0.4, txTotalGb: 96.3, connectedAgoMin: 60 * 24 * 19 },
    { mac: 'e0:63:da:88:31:06', name: 'cam-yard', vendor: 'Reolink', type: 'iot', ip: '10.10.30.22', network: 'iot', wired: true, via: 'sw-core-01', port: 15, rxTotalGb: 0.4, txTotalGb: 88.1, connectedAgoMin: 60 * 24 * 19 },
    { mac: '3c:22:fb:91:aa:07', name: 'mbp-elia', vendor: 'Apple', type: 'laptop', ip: '10.10.1.42', network: 'corporate', wired: false, via: 'ap-office', ssid: 'unyct', band: '6 GHz', signal: -48, rxTotalGb: 12.6, txTotalGb: 3.1, connectedAgoMin: 190 },
    { mac: 'f0:99:b6:12:7c:08', name: 'iphone-elia', vendor: 'Apple', type: 'phone', ip: '10.10.1.43', network: 'corporate', wired: false, via: 'ap-living', ssid: 'unyct', band: '5 GHz', signal: -57, rxTotalGb: 3.2, txTotalGb: 0.6, connectedAgoMin: 44 },
    { mac: '9c:b6:d0:44:01:09', name: 'thinkpad-mara', vendor: 'Lenovo', type: 'laptop', ip: '10.10.1.51', network: 'corporate', wired: false, via: 'ap-office', ssid: 'unyct', band: '5 GHz', signal: -61, rxTotalGb: 7.9, txTotalGb: 2.0, connectedAgoMin: 310 },
    { mac: 'b8:27:eb:02:9d:10', name: 'pixel-mara', vendor: 'Google', type: 'phone', ip: '10.10.1.52', network: 'corporate', wired: false, via: 'ap-living', ssid: 'unyct', band: '5 GHz', signal: -66, rxTotalGb: 1.4, txTotalGb: 0.3, connectedAgoMin: 95 },
    { mac: '58:d3:49:aa:10:11', name: 'ipad-kitchen', vendor: 'Apple', type: 'tablet', ip: '10.10.1.60', network: 'corporate', wired: false, via: 'ap-living', ssid: 'unyct', band: '5 GHz', signal: -71, rxTotalGb: 4.0, txTotalGb: 0.2, connectedAgoMin: 60 * 9 },
    { mac: '7c:bb:8a:65:20:12', name: 'switch-console', vendor: 'Nintendo', type: 'console', ip: '10.10.1.70', network: 'corporate', wired: false, via: 'ap-living', ssid: 'unyct', band: '5 GHz', signal: -63, rxTotalGb: 22.7, txTotalGb: 0.8, connectedAgoMin: 30 },
    { mac: '24:0a:c4:11:3e:13', name: 'shelly-plug-desk', vendor: 'Espressif', type: 'iot', ip: '10.10.30.40', network: 'iot', wired: false, via: 'ap-office', ssid: 'unyct-iot', band: '2.4 GHz', signal: -58, rxTotalGb: 0.01, txTotalGb: 0.02, connectedAgoMin: 60 * 24 * 6 },
    { mac: '24:0a:c4:11:3e:14', name: 'shelly-plug-tv', vendor: 'Espressif', type: 'iot', ip: '10.10.30.41', network: 'iot', wired: false, via: 'ap-living', ssid: 'unyct-iot', band: '2.4 GHz', signal: -77, rxTotalGb: 0.01, txTotalGb: 0.02, connectedAgoMin: 60 * 24 * 6 },
    { mac: '50:02:91:7a:c0:15', name: 'thermostat-hall', vendor: 'tado', type: 'iot', ip: '10.10.30.42', network: 'iot', wired: false, via: 'ap-living', ssid: 'unyct-iot', band: '2.4 GHz', signal: -69, rxTotalGb: 0.05, txTotalGb: 0.04, connectedAgoMin: 60 * 24 * 11 },
    { mac: 'a0:20:a6:31:9b:16', name: 'vacuum', vendor: 'Roborock', type: 'iot', ip: '10.10.30.43', network: 'iot', wired: false, via: 'ap-living', ssid: 'unyct-iot', band: '2.4 GHz', signal: -81, rxTotalGb: 0.3, txTotalGb: 0.6, connectedAgoMin: 60 * 2 },
    { mac: 'd4:f5:47:01:22:17', name: 'speaker-office', vendor: 'Sonos', type: 'iot', ip: '10.10.30.44', network: 'iot', wired: false, via: 'ap-office', ssid: 'unyct-iot', band: '5 GHz', signal: -55, rxTotalGb: 9.3, txTotalGb: 0.2, connectedAgoMin: 60 * 24 * 3 },
    { mac: '8a:31:5c:e0:44:18', name: 'guest-android', vendor: 'Samsung', type: 'phone', ip: '10.10.40.12', network: 'guest', wired: false, via: 'ap-living', ssid: 'unyct-guest', band: '5 GHz', signal: -68, rxTotalGb: 0.6, txTotalGb: 0.1, connectedAgoMin: 75 },
    { mac: '6e:12:09:bb:3f:19', name: '6e:12:09:bb:3f:19', vendor: 'Unknown', type: 'phone', ip: '10.10.40.13', network: 'guest', wired: false, via: 'ap-office', ssid: 'unyct-guest', band: '2.4 GHz', signal: -84, rxTotalGb: 0.02, txTotalGb: 0.01, connectedAgoMin: 8 },
    // lab-01
    { site: 'lab-01', mac: '3c:22:fb:91:aa:20', name: 'mbp-elia', vendor: 'Apple', type: 'laptop', ip: '10.20.10.142', network: 'lab-servers', wired: false, via: 'ap-lab-01', ssid: 'lab', band: '5 GHz', signal: -52, rxTotalGb: 2.2, txTotalGb: 0.9, connectedAgoMin: 120 },
    { site: 'lab-01', mac: '00:e0:4c:68:01:21', name: 'lab-01', vendor: 'Minisforum', type: 'server', ip: '10.20.10.2', network: 'lab-servers', wired: true, via: 'sw-lab-01', port: 2, rxTotalGb: 64.1, txTotalGb: 31.7, connectedAgoMin: 60 * 24 * 8 },
    { site: 'lab-01', mac: 'b8:27:eb:44:aa:22', name: 'pi-ci-runner', vendor: 'Raspberry Pi', type: 'server', ip: '10.20.10.40', network: 'lab-servers', wired: false, via: 'ap-lab-01', ssid: 'lab', band: '2.4 GHz', signal: -62, rxTotalGb: 5.6, txTotalGb: 1.1, connectedAgoMin: 60 * 24 * 2 }
  ];
  return raw.map(({ connectedAgoMin, site, ...c }) => ({
    ...c,
    site: site ?? 'fra-01',
    rxMbps: 0,
    txMbps: 0,
    blocked: false,
    connectedAt: ago(connectedAgoMin * MIN)
  }));
}

export function seedZones(): Zone[] {
  return [
    {
      id: 'unyct.com', name: 'unyct.com', plan: 'Pro', status: 'active',
      nameservers: ['ada.ns.edge.net', 'kai.ns.edge.net'],
      settings: { sslMode: 'strict', alwaysHttps: true, minTls: '1.2', underAttack: false, botFight: true, cacheLevel: 'standard', browserTtl: 14400, developmentMode: false }
    },
    {
      id: 'aelytud.dev', name: 'aelytud.dev', plan: 'Free', status: 'active',
      nameservers: ['ada.ns.edge.net', 'kai.ns.edge.net'],
      settings: { sslMode: 'full', alwaysHttps: true, minTls: '1.2', underAttack: false, botFight: false, cacheLevel: 'standard', browserTtl: 3600, developmentMode: false }
    }
  ];
}

export function seedDns(): DnsRecord[] {
  let n = 0;
  const rec = (zone: string, type: DnsRecord['type'], name: string, content: string, proxied: boolean, extra: Partial<DnsRecord> = {}): DnsRecord => ({
    id: `rec-${++n}`, zone, type, name, content, proxied, ttl: 1, modifiedAt: ago((n * 37 % 90) * DAY / 3), ...extra
  });
  return [
    rec('unyct.com', 'A', 'unyct.com', '185.42.117.9', true),
    rec('unyct.com', 'CNAME', 'www', 'unyct.com', true),
    rec('unyct.com', 'CNAME', 'auth', 'tunnel-fra-01.edge.net', true, { comment: 'Authentik' }),
    rec('unyct.com', 'CNAME', 'keto', 'tunnel-fra-01.edge.net', true, { comment: 'Keto workspaces' }),
    rec('unyct.com', 'CNAME', 'grafana', 'tunnel-fra-01.edge.net', true),
    rec('unyct.com', 'CNAME', 'halcyon', 'tunnel-fra-01.edge.net', true),
    rec('unyct.com', 'A', 'vpn', '185.42.117.9', false, { ttl: 300, comment: 'WireGuard, must stay DNS only' }),
    rec('unyct.com', 'AAAA', 'vpn', '2a02:8070:a1::9', false, { ttl: 300 }),
    rec('unyct.com', 'A', 'lab', '91.64.12.200', false, { ttl: 120 }),
    rec('unyct.com', 'MX', 'unyct.com', 'mx1.mailhost.eu', false, { priority: 10, ttl: 3600 }),
    rec('unyct.com', 'MX', 'unyct.com', 'mx2.mailhost.eu', false, { priority: 20, ttl: 3600 }),
    rec('unyct.com', 'TXT', 'unyct.com', 'v=spf1 include:mailhost.eu -all', false, { ttl: 3600 }),
    rec('unyct.com', 'TXT', '_dmarc', 'v=DMARC1; p=quarantine; rua=mailto:dmarc@unyct.com', false, { ttl: 3600 }),
    rec('unyct.com', 'SRV', '_minecraft._tcp.play', '0 5 25565 halcyon.unyct.com', false, { priority: 0, ttl: 300 }),
    rec('aelytud.dev', 'CNAME', 'aelytud.dev', 'pages.edge.net', true),
    rec('aelytud.dev', 'CNAME', 'docs', 'pages.edge.net', true),
    rec('aelytud.dev', 'TXT', '_verify', 'edge-verify=7f3c91a0', false)
  ];
}

export function seedTunnels(): Tunnel[] {
  return [
    {
      id: 'tunnel-fra-01', name: 'tunnel-fra-01', status: 'healthy', connectors: 2,
      routes: [
        { hostname: 'auth.unyct.com', service: 'http://10.10.20.31:9000' },
        { hostname: 'keto.unyct.com', service: 'http://10.10.20.41:8080' },
        { hostname: 'grafana.unyct.com', service: 'http://10.10.20.11:3000' },
        { hostname: 'halcyon.unyct.com', service: 'http://10.10.20.52:8443' }
      ]
    },
    {
      id: 'tunnel-lab-01', name: 'tunnel-lab-01', status: 'degraded', connectors: 1,
      routes: [{ hostname: 'preview.aelytud.dev', service: 'http://10.20.10.22:5173' }]
    }
  ];
}

type RuleSeed = Omit<AlertRule, 'state' | 'activeSince' | 'lastEval' | 'value' | 'silencedUntil' | 'history'>;

export const ALERT_RULES: RuleSeed[] = [
  { id: 'host-down', site: 'fra-01', name: 'Host down', folder: 'Compute', severity: 'critical', expr: 'up{job="node"} == 0', forDuration: '1m', summary: 'A guest stopped responding to its node exporter', labels: { team: 'ops' } },
  { id: 'host-degraded', site: 'fra-01', name: 'Guest degraded', folder: 'Compute', severity: 'warning', expr: 'kronos_guest_healthy == 0', forDuration: '2m', summary: 'Health check reports a degraded guest', labels: { team: 'ops' } },
  { id: 'host-cpu', site: 'fra-01', name: 'CPU above 80 %', folder: 'Compute', severity: 'warning', expr: 'avg by (instance) (rate(cpu_busy[5m])) > 0.8', forDuration: '5m', summary: 'Sustained CPU saturation on a guest', labels: { team: 'ops' } },
  { id: 'etcd-lag', site: 'fra-01', name: 'etcd follower lag', folder: 'Kubernetes', severity: 'warning', expr: 'etcd_server_leader_changes_seen_total > 0 or etcd_raft_lag > 2', forDuration: '5m', summary: 'A control-plane member is behind the raft leader', labels: { team: 'platform' } },
  { id: 'device-offline', site: 'fra-01', name: 'Network device offline', folder: 'Network', severity: 'critical', expr: 'unifi_device_up == 0', forDuration: '2m', summary: 'A switch or access point lost its uplink', labels: { team: 'network' } },
  { id: 'firmware', site: 'fra-01', name: 'Firmware out of date', folder: 'Network', severity: 'info', expr: 'device_firmware_behind > 0', forDuration: '1d', summary: 'Devices with a newer firmware available', labels: { team: 'network' } },
  { id: 'wan-saturation', site: 'fra-01', name: 'WAN above 80 %', folder: 'Network', severity: 'warning', expr: 'rate(wan_rx_bytes[5m]) / wan_capacity > 0.8', forDuration: '10m', summary: 'WAN downlink close to the contracted rate', labels: { team: 'network' } },
  { id: 'cert-expiry', site: 'fra-01', name: 'Certificate expires in 14 days', folder: 'Edge', severity: 'warning', expr: 'probe_ssl_earliest_cert_expiry - time() < 14 * 86400', forDuration: '1h', summary: 'mail.unyct.com certificate is not renewing', labels: { team: 'ops' } },
  { id: 'tunnel-degraded', site: 'lab-01', name: 'Tunnel degraded', folder: 'Edge', severity: 'warning', expr: 'tunnel_connectors < 2', forDuration: '5m', summary: 'tunnel-lab-01 runs on one connector', labels: { team: 'ops' } },
  { id: 'backup-age', site: 'fra-01', name: 'Backup older than 26 h', folder: 'Storage', severity: 'critical', expr: 'time() - pbs_last_backup > 26 * 3600', forDuration: '15m', summary: 'Proxmox backup job missed its window', labels: { team: 'ops' } }
];
