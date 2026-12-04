import {
  pushToast,
  type AreaSeries,
  type BarDatum,
  type FileDropItem,
  type LogLine,
  type TimelineItem,
  type TopoLink,
  type TopoNodeKind,
  type TopoZone,
  type UptimeDay
} from '$lib';

export type ClusterId = 'prod-eu' | 'staging-lab';
export type HostState =
  | 'Running'
  | 'Degraded'
  | 'Stopped'
  | 'Failed'
  | 'Booting'
  | 'Stopping'
  | 'Reconciling';

export interface HostItem extends Record<string, unknown> {
  id: number;
  name: string;
  kind: 'VM' | 'CT' | 'K8s';
  topoKind: TopoNodeKind;
  node: string;
  ip: string;
  cpu: number;
  memUsed: number;
  memMax: number;
  diskUsed: number;
  diskMax: number;
  uptime: string;
  state: HostState;
  tags: string[];
  x: number;
  y: number;
  facts: string;
  events: TimelineItem[];
}

export interface ManifestEntry {
  path: string;
  size: string;
  kind: string;
  content: string;
}

export interface ClusterData {
  id: ClusterId;
  name: string;
  sub: string;
  hosts: HostItem[];
  cpuSeries: number[];
  gpuSeries: number[];
  prevSeries: number[];
  requestBars: BarDatum[];
  manifests: ManifestEntry[];
}

function nowStamp(): string {
  return new Date().toTimeString().slice(0, 8);
}

function shortTime(): string {
  return new Date().toTimeString().slice(0, 5);
}

function cloneInitialClusters(): Record<ClusterId, ClusterData> {
  return {
    'prod-eu': {
      id: 'prod-eu',
      name: 'prod-eu',
      sub: 'fra-01',
      cpuSeries: [22, 24, 21, 28, 35, 31, 44, 52, 48, 41, 39, 46],
      gpuSeries: [14, 18, 16, 22, 29, 42, 64, 58, 51, 45, 49, 54],
      prevSeries: [19, 20, 22, 21, 25, 27, 29, 31, 28, 26, 28, 30],
      requestBars: [
        { label: '00:00', value: 180 },
        { label: '02:00', value: 140 },
        { label: '04:00', value: 125 },
        { label: '06:00', value: 210 },
        { label: '08:00', value: 420 },
        { label: '10:00', value: 590 },
        { label: '12:00', value: 640 },
        { label: '14:00', value: 780 },
        { label: '16:00', value: 690 },
        { label: '18:00', value: 530 },
        { label: '20:00', value: 410 },
        { label: '22:00', value: 320 }
      ],
      manifests: [
        {
          path: 'templates/gpu-desktop.yaml',
          size: '4.2 KB',
          kind: 'WorkspaceTemplate',
          content: [
            'apiVersion: keto.io/v1alpha1',
            'kind: WorkspaceTemplate',
            'metadata:',
            '  name: gpu-desktop',
            '  namespace: keto-system',
            'spec:',
            '  displayName: Debian GPU Workstation',
            '  resources:',
            '    limits: { cpu: "4", memory: "16Gi" }',
            '    gpu: { resourceName: nvidia.com/gpu, count: 1 }'
          ].join('\n')
        },
        {
          path: 'quotas/power-users.yaml',
          size: '1.1 KB',
          kind: 'WorkspaceQuota',
          content: [
            'apiVersion: keto.io/v1alpha1',
            'kind: WorkspaceQuota',
            'metadata:',
            '  name: power-users',
            '  namespace: keto-system',
            'spec:',
            '  scope: { type: Group, subject: admins }',
            '  limits: { maxConcurrentWorkspaces: 8, maxTotalGpu: 2 }'
          ].join('\n')
        },
        {
          path: 'network/internet-only.yaml',
          size: '0.9 KB',
          kind: 'WorkspaceNetworkPolicy',
          content: [
            'apiVersion: keto.io/v1alpha1',
            'kind: WorkspaceNetworkPolicy',
            'metadata:',
            '  name: internet-only',
            '  namespace: keto-system',
            'spec:',
            '  mode: InternetOnly',
            '  allowDns: true'
          ].join('\n')
        }
      ],
      hosts: [
        {
          id: 1001,
          name: 'mgmt-01',
          kind: 'VM',
          topoKind: 'cluster',
          node: 'pve-01',
          ip: '10.10.20.11',
          cpu: 18,
          memUsed: 7.4,
          memMax: 16,
          diskUsed: 42,
          diskMax: 128,
          uptime: '41 d',
          state: 'Running',
          tags: ['control-plane', 'etcd'],
          x: 340,
          y: 44,
          facts: 'Debian 13 · RKE2 leader',
          events: [
            { time: '14:10', title: 'Snapshot verified', actor: 'pbs-01', tone: 'success' },
            { time: '03:12', title: 'Backed up', actor: 'pbs-01', meta: '38 GB', tone: 'success' }
          ]
        },
        {
          id: 1002,
          name: 'mgmt-02',
          kind: 'VM',
          topoKind: 'cluster',
          node: 'pve-02',
          ip: '10.10.20.12',
          cpu: 64,
          memUsed: 11.2,
          memMax: 16,
          diskUsed: 71,
          diskMax: 128,
          uptime: '2 h',
          state: 'Degraded',
          tags: ['control-plane', 'etcd'],
          x: 340,
          y: 128,
          facts: 'etcd 3 revisions behind leader',
          events: [
            { time: '21:58', title: 'etcd fell behind', detail: '3 revisions', tone: 'warning' },
            { time: '19:42', title: 'Restarted', actor: 'elia', tone: 'success' }
          ]
        },
        {
          id: 1003,
          name: 'kairos',
          kind: 'CT',
          topoKind: 'firewall',
          node: 'pve-01',
          ip: '10.10.20.31',
          cpu: 9,
          memUsed: 3.1,
          memMax: 8,
          diskUsed: 18,
          diskMax: 64,
          uptime: '12 d',
          state: 'Running',
          tags: ['auth', 'edge'],
          x: 96,
          y: 86,
          facts: 'Authentik Outpost · WireGuard',
          events: [
            { time: '20:15', title: 'Cert renewed', actor: 'cert-manager', tone: 'success' }
          ]
        },
        {
          id: 1004,
          name: 'k8s-gpu-01',
          kind: 'K8s',
          topoKind: 'gpu',
          node: 'pve-02',
          ip: '10.10.20.41',
          cpu: 42,
          memUsed: 24.6,
          memMax: 32,
          diskUsed: 140,
          diskMax: 256,
          uptime: '19 d',
          state: 'Running',
          tags: ['keto', 'gpu'],
          x: 610,
          y: 44,
          facts: 'RTX 4090 · Selkies 2.x',
          events: [
            { time: '18:30', title: 'Workspace ws-901a attached', actor: 'keto-proxy', tone: 'info' }
          ]
        },
        {
          id: 1005,
          name: 'halcyon-01',
          kind: 'K8s',
          topoKind: 'server',
          node: 'pve-02',
          ip: '10.10.20.52',
          cpu: 31,
          memUsed: 10.8,
          memMax: 16,
          diskUsed: 88,
          diskMax: 200,
          uptime: '9 d',
          state: 'Running',
          tags: ['halcyon', 'gaming'],
          x: 610,
          y: 128,
          facts: 'Game pods active',
          events: [
            { time: '17:04', title: 'Scaled server pool', actor: 'halcyon-operator', tone: 'info' }
          ]
        },
        {
          id: 1006,
          name: 'nas-01',
          kind: 'VM',
          topoKind: 'nas',
          node: 'pve-01',
          ip: '10.10.20.60',
          cpu: 14,
          memUsed: 12.0,
          memMax: 16,
          diskUsed: 620,
          diskMax: 1000,
          uptime: '63 d',
          state: 'Running',
          tags: ['storage', 'pbs'],
          x: 340,
          y: 232,
          facts: 'ZFS mirror · Longhorn NFS',
          events: [
            { time: '04:00', title: 'ZFS scrub completed', meta: '0 errors', tone: 'success' }
          ]
        },
        {
          id: 1007,
          name: 'homemanager',
          kind: 'K8s',
          topoKind: 'server',
          node: 'pve-01',
          ip: '10.10.20.71',
          cpu: 7,
          memUsed: 1.9,
          memMax: 4,
          diskUsed: 12,
          diskMax: 32,
          uptime: '27 d',
          state: 'Running',
          tags: ['iot', 'surrealdb'],
          x: 610,
          y: 232,
          facts: 'Zigbee2MQTT · SurrealDB',
          events: [
            { time: '22:04', title: 'SurrealDB live query synced', tone: 'info' }
          ]
        },
        {
          id: 1008,
          name: 'autoland',
          kind: 'K8s',
          topoKind: 'cloud',
          node: 'pve-01',
          ip: '10.10.20.80',
          cpu: 4,
          memUsed: 0.8,
          memMax: 2,
          diskUsed: 4,
          diskMax: 16,
          uptime: '41 d',
          state: 'Running',
          tags: ['edge', 'auth'],
          x: 96,
          y: 232,
          facts: 'Jumpservice · App manifest',
          events: [
            { time: '21:56', title: 'Manifest cache refreshed', tone: 'info' }
          ]
        },
        {
          id: 1012,
          name: 'hydrodactyl',
          kind: 'VM',
          topoKind: 'server',
          node: 'pve-02',
          ip: '10.10.30.12',
          cpu: 0,
          memUsed: 0,
          memMax: 8,
          diskUsed: 24,
          diskMax: 64,
          uptime: '–',
          state: 'Stopped',
          tags: ['staging'],
          x: 340,
          y: 310,
          facts: 'Standby runner (powered off)',
          events: [
            { time: '11:20', title: 'Powered off cleanly', actor: 'elia', tone: 'info' }
          ]
        },
        {
          id: 1013,
          name: 'elytra-01',
          kind: 'VM',
          topoKind: 'switch',
          node: 'pve-02',
          ip: '10.10.30.13',
          cpu: 0,
          memUsed: 0,
          memMax: 12,
          diskUsed: 38,
          diskMax: 64,
          uptime: '–',
          state: 'Failed',
          tags: ['staging', 'edge'],
          x: 610,
          y: 310,
          facts: 'CNI interface carrier lost',
          events: [
            { time: '22:01', title: 'veth0 carrier lost', detail: 'bridge vmbr2', tone: 'danger' }
          ]
        }
      ]
    },
    'staging-lab': {
      id: 'staging-lab',
      name: 'staging-lab',
      sub: 'k3s-dev',
      cpuSeries: [12, 15, 14, 19, 24, 20, 26, 31, 27, 22, 25, 28],
      gpuSeries: [0, 8, 12, 10, 18, 22, 16, 20, 15, 12, 14, 18],
      prevSeries: [10, 12, 11, 14, 16, 15, 18, 20, 19, 17, 18, 19],
      requestBars: [
        { label: '00:00', value: 45 },
        { label: '02:00', value: 38 },
        { label: '04:00', value: 42 },
        { label: '06:00', value: 64 },
        { label: '08:00', value: 120 },
        { label: '10:00', value: 185 },
        { label: '12:00', value: 160 },
        { label: '14:00', value: 210 },
        { label: '16:00', value: 175 },
        { label: '18:00', value: 130 },
        { label: '20:00', value: 95 },
        { label: '22:00', value: 78 }
      ],
      manifests: [
        {
          path: 'dev/kind-cluster.yaml',
          size: '1.6 KB',
          kind: 'ClusterConfig',
          content: [
            'kind: Cluster',
            'apiVersion: kind.x-k8s.io/v1alpha4',
            'name: keto-staging',
            'nodes:',
            '  - role: control-plane',
            '  - role: worker'
          ].join('\n')
        },
        {
          path: 'dev/values-staging.yaml',
          size: '1.2 KB',
          kind: 'HelmValues',
          content: [
            'auth:',
            '  mode: dev',
            'routing:',
            '  mode: path',
            '  publicBaseUrl: http://localhost:5173'
          ].join('\n')
        }
      ],
      hosts: [
        {
          id: 2001,
          name: 'k3s-dev-01',
          kind: 'K8s',
          topoKind: 'cluster',
          node: 'lab-01',
          ip: '10.20.10.11',
          cpu: 24,
          memUsed: 4.8,
          memMax: 16,
          diskUsed: 32,
          diskMax: 128,
          uptime: '6 d',
          state: 'Running',
          tags: ['control-plane', 'staging'],
          x: 220,
          y: 90,
          facts: 'k3s v1.32 · single-node control plane',
          events: [{ time: '18:12', title: 'Helm upgrade keto', actor: 'elia', tone: 'success' }]
        },
        {
          id: 2002,
          name: 'keto-preview',
          kind: 'K8s',
          topoKind: 'gpu',
          node: 'lab-01',
          ip: '10.20.10.22',
          cpu: 18,
          memUsed: 6.2,
          memMax: 16,
          diskUsed: 48,
          diskMax: 128,
          uptime: '3 d',
          state: 'Running',
          tags: ['keto', 'staging'],
          x: 520,
          y: 90,
          facts: 'Selkies 2.x PR preview',
          events: [{ time: '16:40', title: 'Image prepulled', tone: 'info' }]
        },
        {
          id: 2003,
          name: 'postgres-dev',
          kind: 'CT',
          topoKind: 'nas',
          node: 'lab-01',
          ip: '10.20.10.30',
          cpu: 6,
          memUsed: 1.4,
          memMax: 8,
          diskUsed: 14,
          diskMax: 64,
          uptime: '6 d',
          state: 'Running',
          tags: ['storage', 'staging'],
          x: 370,
          y: 230,
          facts: 'PostgreSQL 17 · sqlx migrations',
          events: [{ time: '12:05', title: 'Applied 004_sessions.sql', tone: 'success' }]
        }
      ]
    }
  };
}

let clusters = $state<Record<ClusterId, ClusterData>>(cloneInitialClusters());
let activeClusterId = $state<ClusterId>('prod-eu');
let selectedHostByCluster = $state<Record<ClusterId, number>>({
  'prod-eu': 1002,
  'staging-lab': 2001
});

let liveTicks = $state<boolean>(false);
let simulateApiFault = $state<boolean>(false);
let busyOps = $state<number>(0);
let rangeLabel = $state<string>('Last 7 days');
let timeLabels = $state<string[]>([
  '00:00', '02:00', '04:00', '06:00', '08:00', '10:00',
  '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'
]);

let logs = $state<LogLine[]>([
  { id: 1, time: '21:54:10', level: 'info', source: 'keto-operator', msg: 'reconciled workspace ws-901a on k8s-gpu-01' },
  { id: 2, time: '21:56:03', level: 'debug', source: 'autoland', msg: 'served app manifest to uid=elia (4 apps)' },
  { id: 3, time: '21:58:19', level: 'warn', source: 'etcd', msg: 'mgmt-02 fell 3 revisions behind raft leader' },
  { id: 4, time: '22:01:44', level: 'error', source: 'elytra-01', msg: 'veth0 carrier lost on bridge vmbr2' },
  { id: 5, time: '22:04:12', level: 'info', source: 'homemanager', msg: 'surrealdb LIVE SELECT pushed 14 sensor deltas' }
]);

let uploadFiles = $state<FileDropItem[]>([
  { name: 'gpu-desktop.yaml', size: '4.2 KB', state: 'Verified', tone: 'success', progress: 100 }
]);

let logSeq = 100;

export const UPTIME_DAYS: UptimeDay[] = Array.from({ length: 30 }, (_, i) => {
  if (i === 11) return { state: 'degraded', uptime: '99.1%', duration: '12 min', note: 'Ingress reload' };
  if (i === 23) return { state: 'down', uptime: '96.4%', duration: '38 min', note: 'UPS switch test' };
  if (i === 29) return { state: 'degraded', uptime: '99.7%', duration: '4 min', note: 'mgmt-02 etcd lag' };
  return { state: 'up', uptime: '100%', note: 'No incidents' };
});

export const PROD_ZONES: TopoZone[] = [
  { x: 64, y: 20, w: 214, h: 318, label: 'Edge & identity' },
  { x: 306, y: 20, w: 230, h: 356, label: 'Control plane & storage' },
  { x: 576, y: 20, w: 224, h: 356, label: 'Workloads' }
];

export const STAGING_ZONES: TopoZone[] = [
  { x: 140, y: 36, w: 580, h: 280, label: 'k3s-dev cluster' }
];

function mutateHost(clusterId: ClusterId, hostId: number, patch: Partial<HostItem>): void {
  const c = clusters[clusterId];
  c.hosts = c.hosts.map((h) => (h.id === hostId ? { ...h, ...patch } : h));
}

function addHostEvent(clusterId: ClusterId, hostId: number, event: TimelineItem): void {
  const c = clusters[clusterId];
  c.hosts = c.hosts.map((h) =>
    h.id === hostId ? { ...h, events: [event, ...h.events.slice(0, 9)] } : h
  );
}

export function appendLog(level: LogLine['level'], source: string, msg: string): void {
  logs = [...logs.slice(-79), { id: ++logSeq, time: nowStamp(), level, source, msg }];
}

export function getBackend() {
  return {
    get clusterId() {
      return activeClusterId;
    },
    get cluster() {
      return clusters[activeClusterId];
    },
    get allClusters() {
      return Object.values(clusters);
    },
    get hosts() {
      return clusters[activeClusterId].hosts;
    },
    get selectedHostId() {
      return selectedHostByCluster[activeClusterId];
    },
    set selectedHostId(id: number) {
      selectedHostByCluster[activeClusterId] = id;
    },
    get selectedHost() {
      const list = clusters[activeClusterId].hosts;
      return list.find((h) => h.id === selectedHostByCluster[activeClusterId]) ?? list[0]!;
    },
    get liveTicks() {
      return liveTicks;
    },
    set liveTicks(v: boolean) {
      liveTicks = v;
    },
    get simulateApiFault() {
      return simulateApiFault;
    },
    set simulateApiFault(v: boolean) {
      simulateApiFault = v;
    },
    get isBusy() {
      return busyOps > 0;
    },
    get rangeLabel() {
      return rangeLabel;
    },
    get timeLabels() {
      return timeLabels;
    },
    get areaSeries(): AreaSeries[] {
      const c = clusters[activeClusterId];
      return [
        { name: 'Cluster CPU', data: c.cpuSeries },
        { name: 'GPU compute', data: c.gpuSeries },
        { name: 'Previous period', data: c.prevSeries, muted: true }
      ];
    },
    get requestBars() {
      return clusters[activeClusterId].requestBars;
    },
    get manifests() {
      return clusters[activeClusterId].manifests;
    },
    get logs() {
      return logs;
    },
    get uploadFiles() {
      return uploadFiles;
    },
    get degradedCount() {
      return clusters[activeClusterId].hosts.filter(
        (h) => h.state === 'Degraded' || h.state === 'Failed'
      ).length;
    },
    get runningCount() {
      return clusters[activeClusterId].hosts.filter((h) => h.state === 'Running').length;
    },
    get topoZones(): TopoZone[] {
      return activeClusterId === 'prod-eu' ? PROD_ZONES : STAGING_ZONES;
    },
    get topoLinks(): TopoLink[] {
      const list = clusters[activeClusterId].hosts;
      const byName = (n: string) => list.find((h) => h.name === n);
      const linkState = (a?: HostItem, b?: HostItem): TopoLink['state'] => {
        if (!a || !b) return 'idle';
        if (a.state === 'Stopped' || b.state === 'Stopped') return 'idle';
        if (a.state === 'Failed' || b.state === 'Failed' || a.state === 'Degraded' || b.state === 'Degraded') {
          return 'degraded';
        }
        return 'active';
      };

      if (activeClusterId === 'staging-lab') {
        return [
          {
            from: 'k3s-dev-01',
            to: 'keto-preview',
            points: [[372, 116], [520, 116]],
            speed: '10g',
            state: linkState(byName('k3s-dev-01'), byName('keto-preview')),
            label: 'cni0',
            ports: ['eth0', 'eth0'],
            rate: '480 Mbps'
          },
          {
            from: 'k3s-dev-01',
            to: 'postgres-dev',
            points: [[296, 142], [296, 256], [370, 256]],
            speed: '1g',
            state: linkState(byName('k3s-dev-01'), byName('postgres-dev')),
            ports: ['eth1', 'pg5432'],
            rate: '34 Mbps'
          }
        ];
      }

      return [
        {
          from: 'kairos',
          to: 'mgmt-01',
          points: [[248, 112], [294, 112], [294, 70], [340, 70]],
          speed: '10g',
          state: linkState(byName('kairos'), byName('mgmt-01')),
          label: '10G trunk',
          ports: ['eth0', 'ens18'],
          rate: '1.8 Gbps'
        },
        {
          from: 'kairos',
          to: 'mgmt-02',
          points: [[248, 112], [294, 112], [294, 154], [340, 154]],
          speed: '1g',
          state: linkState(byName('kairos'), byName('mgmt-02')),
          label: byName('mgmt-02')?.state === 'Degraded' ? 'raft lag' : '1G',
          ports: ['eth1', 'ens18'],
          rate: byName('mgmt-02')?.state === 'Stopped' ? '0 bps' : '240 Mbps'
        },
        {
          from: 'autoland',
          to: 'kairos',
          points: [[172, 232], [172, 138]],
          speed: 'virtual',
          state: linkState(byName('autoland'), byName('kairos')),
          ports: ['veth4', 'outpost'],
          rate: '42 Mbps'
        },
        {
          from: 'mgmt-01',
          to: 'k8s-gpu-01',
          points: [[492, 70], [610, 70]],
          speed: '10g',
          state: linkState(byName('mgmt-01'), byName('k8s-gpu-01')),
          ports: ['cni0', 'cni0'],
          rate: '3.4 Gbps'
        },
        {
          from: 'mgmt-02',
          to: 'halcyon-01',
          points: [[492, 154], [610, 154]],
          speed: '1g',
          state: linkState(byName('mgmt-02'), byName('halcyon-01')),
          ports: ['cni0', 'cni0'],
          rate: '620 Mbps'
        },
        {
          from: 'nas-01',
          to: 'homemanager',
          points: [[492, 258], [610, 258]],
          speed: '10g',
          state: linkState(byName('nas-01'), byName('homemanager')),
          label: 'NFSv4',
          ports: ['bond0', 'eth0'],
          rate: '910 Mbps'
        },
        {
          from: 'hydrodactyl',
          to: 'elytra-01',
          points: [[492, 336], [610, 336]],
          speed: 'virtual',
          state: linkState(byName('hydrodactyl'), byName('elytra-01')),
          ports: ['vmbr2', 'veth0'],
          rate: byName('elytra-01')?.state === 'Running' ? '120 Mbps' : '0 bps'
        }
      ];
    }
  };
}

export function switchCluster(next: ClusterId): void {
  if (activeClusterId === next) return;
  activeClusterId = next;
  appendLog('info', 'context', `switched cluster context to ${next}`);
  pushToast({ title: `Cluster: ${next}`, tone: 'info' });
}

export function refreshTelemetry(nextRange?: string): void {
  const c = clusters[activeClusterId];
  busyOps += 1;
  if (nextRange) rangeLabel = nextRange;
  window.setTimeout(() => {
    c.cpuSeries = c.cpuSeries.map((v) =>
      Math.max(8, Math.min(92, Math.round(v + (Math.random() * 14 - 7))))
    );
    c.gpuSeries = c.gpuSeries.map((v) =>
      Math.max(0, Math.min(96, Math.round(v + (Math.random() * 16 - 8))))
    );
    c.requestBars = c.requestBars.map((b) => ({
      ...b,
      value: Math.max(40, Math.min(960, Math.round(b.value + (Math.random() * 140 - 70))))
    }));
    busyOps = Math.max(0, busyOps - 1);
    appendLog('info', 'telemetry', `refreshed ${c.name} metrics (${rangeLabel})`);
  }, 420);
}

export function stepLiveTelemetry(): void {
  const c = clusters[activeClusterId];
  const nextCpu = Math.max(
    8,
    Math.min(88, Math.round((c.cpuSeries[c.cpuSeries.length - 1] ?? 30) + (Math.random() * 10 - 5)))
  );
  const nextGpu = Math.max(
    0,
    Math.min(94, Math.round((c.gpuSeries[c.gpuSeries.length - 1] ?? 20) + (Math.random() * 12 - 6)))
  );
  c.cpuSeries = [...c.cpuSeries.slice(1), nextCpu];
  c.gpuSeries = [...c.gpuSeries.slice(1), nextGpu];
  const lastBar = c.requestBars[c.requestBars.length - 1] ?? { label: '22:00', value: 200 };
  const stamp = nowStamp().slice(0, 5);
  c.requestBars = [
    ...c.requestBars.slice(1),
    { label: stamp, value: Math.max(40, Math.min(950, Math.round(lastBar.value + (Math.random() * 120 - 60)))) }
  ];
  timeLabels = [...timeLabels.slice(1), stamp];
  c.hosts = c.hosts.map((h) =>
    h.state === 'Running' || h.state === 'Degraded'
      ? { ...h, cpu: Math.max(2, Math.min(94, Math.round(h.cpu + (Math.random() * 6 - 3)))) }
      : h
  );
  appendLog('debug', 'metrics-exporter', `${c.name} sample cpu=${nextCpu}% gpu=${nextGpu}%`);
}

export function shutdownHost(id: number): void {
  const cId = activeClusterId;
  const host = clusters[cId].hosts.find((h) => h.id === id);
  if (!host || host.state === 'Stopped' || host.state === 'Stopping') return;

  busyOps += 1;
  mutateHost(cId, id, { state: 'Stopping', facts: 'Draining connections & stopping systemd' });
  appendLog('info', host.name, `draining workloads and shutting down (${host.ip})`);
  addHostEvent(cId, id, { time: shortTime(), title: 'Stopping', actor: 'elia', tone: 'warning' });

  window.setTimeout(() => {
    mutateHost(cId, id, {
      state: 'Stopped',
      cpu: 0,
      memUsed: 0,
      uptime: '–',
      facts: 'Powered off cleanly'
    });
    busyOps = Math.max(0, busyOps - 1);
    appendLog('info', host.name, 'powered off (exit code 0)');
    addHostEvent(cId, id, { time: shortTime(), title: 'Stopped', actor: 'systemd', tone: 'info' });
    pushToast({ title: `${host.name} stopped`, tone: 'info' });
  }, 650);
}

export function startHost(id: number): void {
  const cId = activeClusterId;
  const host = clusters[cId].hosts.find((h) => h.id === id);
  if (!host || host.state === 'Running' || host.state === 'Booting') return;

  busyOps += 1;
  mutateHost(cId, id, { state: 'Booting', cpu: 34, facts: 'Booting kernel & joining cluster' });
  appendLog('info', host.name, `starting ${host.kind} on ${host.node}`);
  addHostEvent(cId, id, { time: shortTime(), title: 'Booting', actor: 'elia', live: true, tone: 'info' });

  window.setTimeout(() => {
    mutateHost(cId, id, {
      state: 'Running',
      cpu: 16,
      memUsed: Number((host.memMax * 0.38).toFixed(1)),
      uptime: '1 m',
      facts: 'Healthy'
    });
    busyOps = Math.max(0, busyOps - 1);
    appendLog('info', host.name, `ready on ${host.ip}`);
    addHostEvent(cId, id, { time: shortTime(), title: 'Started', actor: 'kubelet', tone: 'success' });
    pushToast({ title: `${host.name} is Running`, tone: 'success' });
  }, 850);
}

export function rebootHost(id: number): void {
  const cId = activeClusterId;
  const host = clusters[cId].hosts.find((h) => h.id === id);
  if (!host) return;

  busyOps += 1;
  mutateHost(cId, id, { state: 'Stopping', facts: 'Reboot initiated (stopping)' });
  appendLog('info', host.name, 'reboot requested');
  addHostEvent(cId, id, { time: shortTime(), title: 'Rebooting', actor: 'elia', live: true, tone: 'info' });

  window.setTimeout(() => {
    mutateHost(cId, id, { state: 'Booting', cpu: 42, memUsed: 1.2, facts: 'Booting kernel' });
    window.setTimeout(() => {
      mutateHost(cId, id, {
        state: 'Running',
        cpu: 18,
        memUsed: Number((host.memMax * 0.42).toFixed(1)),
        uptime: '1 m',
        facts: 'Rebooted & healthy'
      });
      busyOps = Math.max(0, busyOps - 1);
      appendLog('info', host.name, 'reboot complete -> Running');
      addHostEvent(cId, id, { time: shortTime(), title: 'Reboot complete', actor: 'systemd', tone: 'success' });
      pushToast({ title: `Rebooted ${host.name}`, tone: 'success' });
    }, 700);
  }, 550);
}

export function healHost(id: number): void {
  const cId = activeClusterId;
  const host = clusters[cId].hosts.find((h) => h.id === id);
  if (!host) return;

  busyOps += 1;
  mutateHost(cId, id, { state: 'Reconciling', facts: 'Re-syncing state & CNI links' });
  appendLog('info', host.name, 'running automated recovery');
  addHostEvent(cId, id, { time: shortTime(), title: 'Reconciling', actor: 'operator', live: true, tone: 'info' });

  window.setTimeout(() => {
    mutateHost(cId, id, {
      state: 'Running',
      cpu: 19,
      memUsed: Number((host.memMax * 0.45).toFixed(1)),
      uptime: '1 m',
      facts: 'Recovered & in sync'
    });
    busyOps = Math.max(0, busyOps - 1);
    appendLog('info', host.name, 'recovery succeeded -> Running');
    addHostEvent(cId, id, { time: shortTime(), title: 'Recovered', actor: 'operator', tone: 'success' });
    pushToast({ title: `Recovered ${host.name}`, tone: 'success' });
  }, 700);
}

export function injectFault(id: number): void {
  const cId = activeClusterId;
  const host = clusters[cId].hosts.find((h) => h.id === id);
  if (!host) return;

  mutateHost(cId, id, {
    state: 'Degraded',
    cpu: 78,
    facts: 'Simulated packet loss & high latency'
  });
  appendLog('warn', host.name, 'simulated degradation triggered (78% CPU, packet loss)');
  addHostEvent(cId, id, { time: shortTime(), title: 'Degraded', detail: 'Fault injected', tone: 'warning' });
  pushToast({ title: `${host.name} marked Degraded`, tone: 'warning' });
}

export async function deployWorkload(input: {
  name: string;
  kind: HostItem['kind'];
  node: string;
  memMax: number;
  tags: string[];
  onStep?: (step: number) => void;
}): Promise<HostItem> {
  const cId = activeClusterId;
  const c = clusters[cId];
  busyOps += 1;

  input.onStep?.(0);
  appendLog('info', 'scheduler', `allocating IP & PVC for ${input.name} on ${input.node}`);
  await new Promise((r) => setTimeout(r, 420));

  input.onStep?.(1);
  appendLog('info', 'containerd', `pulling image for ${input.name}`);
  await new Promise((r) => setTimeout(r, 520));

  input.onStep?.(2);
  const nextId = Math.max(1000, ...c.hosts.map((h) => h.id)) + 1;
  const created: HostItem = {
    id: nextId,
    name: input.name.trim() || `worker-${nextId}`,
    kind: input.kind,
    topoKind: input.kind === 'K8s' ? 'cluster' : 'server',
    node: input.node,
    ip: `10.${cId === 'prod-eu' ? 10 : 20}.20.${Math.min(240, 90 + c.hosts.length)}`,
    cpu: 14,
    memUsed: Number((input.memMax * 0.28).toFixed(1)),
    memMax: input.memMax,
    diskUsed: 12,
    diskMax: 64,
    uptime: '1 m',
    state: 'Running',
    tags: input.tags.length > 0 ? input.tags : ['workload'],
    x: 96 + (c.hosts.length % 3) * 240,
    y: 310,
    facts: `Provisioned on ${input.node}`,
    events: [{ time: shortTime(), title: 'Provisioned', actor: 'elia', tone: 'success' }]
  };

  c.hosts = [created, ...c.hosts];
  selectedHostByCluster[cId] = created.id;
  busyOps = Math.max(0, busyOps - 1);
  appendLog('info', created.name, `started on ${created.ip}`);
  pushToast({ title: `Deployed ${created.name}`, description: `Assigned ${created.ip}`, tone: 'success' });
  return created;
}

export function deleteHost(id: number): void {
  const cId = activeClusterId;
  const c = clusters[cId];
  const target = c.hosts.find((h) => h.id === id);
  if (!target) return;
  c.hosts = c.hosts.filter((h) => h.id !== id);
  if (selectedHostByCluster[cId] === id && c.hosts[0]) {
    selectedHostByCluster[cId] = c.hosts[0].id;
  }
  appendLog('warn', target.name, `deleted workload ${target.id}`);
  pushToast({ title: `Deleted ${target.name}`, tone: 'danger' });
}

export function execConsoleCommand(hostId: number, rawCmd: string): string[] {
  const host = clusters[activeClusterId].hosts.find((h) => h.id === hostId);
  const cmd = rawCmd.trim();
  if (!host) return ['error: host not found'];
  if (!cmd) return [];

  appendLog('debug', `${host.name}:tty0`, `$ ${cmd}`);

  const lower = cmd.toLowerCase();
  if (lower === 'help') {
    return [
      'Available commands:',
      '  status     Show live host state and metrics',
      '  uptime     Show host uptime and load',
      '  ps         List running units',
      '  df -h      Show filesystem usage',
      '  reboot     Trigger graceful reboot',
      '  shutdown   Power off host',
      '  heal       Reconcile degraded host',
      '  clear      Clear terminal buffer'
    ];
  }
  if (lower === 'status') {
    return [
      `host=${host.name} id=${host.id} ip=${host.ip} node=${host.node}`,
      `state=${host.state} cpu=${host.cpu}% mem=${host.memUsed}/${host.memMax}GB disk=${host.diskUsed}/${host.diskMax}GB`,
      `note=${host.facts}`
    ];
  }
  if (lower === 'uptime') {
    return [`${nowStamp()} up ${host.uptime}, 1 user, load average: ${(host.cpu / 25).toFixed(2)}, 0.42, 0.38`];
  }
  if (lower === 'df -h') {
    const pct = Math.round((host.diskUsed / (host.diskMax || 1)) * 100);
    return [
      'Filesystem      Size  Used Avail Use% Mounted on',
      `/dev/vda1       ${host.diskMax}G   ${host.diskUsed}G   ${host.diskMax - host.diskUsed}G  ${pct}% /`
    ];
  }
  if (lower === 'ps') {
    if (host.state === 'Stopped') return ['(host is powered off)'];
    return [
      'PID   UNIT                 CPU%   MEM',
      `1     systemd              0.2    14M`,
      `412   containerd           2.1    92M`,
      `819   ${host.name.padEnd(18, ' ')}   ${String(host.cpu).padStart(4, ' ')}   ${host.memUsed.toFixed(1)}G`
    ];
  }
  if (lower === 'shutdown') {
    shutdownHost(host.id);
    return ['Broadcast message: system is going down for poweroff NOW.'];
  }
  if (lower === 'reboot') {
    rebootHost(host.id);
    return ['Broadcast message: system is going down for reboot NOW.'];
  }
  if (lower === 'heal') {
    healHost(host.id);
    return ['Reconciliation started on ' + host.name + '...'];
  }
  return [`sh: ${cmd}: command executed (type "help" for built-ins)`];
}

export async function runApiRequest(
  method: string,
  path: string
): Promise<{ ok: boolean; status: number; body: string; error?: string }> {
  busyOps += 1;
  appendLog('info', 'api', `${method} ${path}`);
  await new Promise((r) => setTimeout(r, 320));
  busyOps = Math.max(0, busyOps - 1);

  if (simulateApiFault) {
    appendLog('error', 'api', `${method} ${path} -> 504 Gateway Timeout (simulated)`);
    return {
      ok: false,
      status: 504,
      body: '',
      error: `504 Gateway Timeout — upstream node ${clusters[activeClusterId].name} did not answer within 3000ms.`
    };
  }

  const c = clusters[activeClusterId];
  if (path === '/api/v1/workspaces') {
    return {
      ok: true,
      status: 200,
      body: JSON.stringify(
        c.hosts.map((h) => ({ id: h.id, name: h.name, ip: h.ip, state: h.state, node: h.node })),
        null,
        2
      )
    };
  }
  if (path === '/api/v1/capacity') {
    const used = c.hosts.reduce((s, h) => s + h.memUsed, 0);
    const max = c.hosts.reduce((s, h) => s + h.memMax, 0);
    return {
      ok: true,
      status: 200,
      body: JSON.stringify({ cluster: c.name, hosts: c.hosts.length, memoryUsedGb: Number(used.toFixed(1)), memoryTotalGb: max }, null, 2)
    };
  }
  return {
    ok: true,
    status: 202,
    body: JSON.stringify({ accepted: true, cluster: c.name, timestamp: new Date().toISOString() }, null, 2)
  };
}

export function uploadManifestFiles(files: File[]): void {
  const cId = activeClusterId;
  const incoming: FileDropItem[] = files.map((f) => ({
    name: f.name,
    size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
    state: 'Uploading',
    tone: 'info',
    progress: 15
  }));
  uploadFiles = [...incoming, ...uploadFiles];
  appendLog('info', 'gitops', `uploading ${files.map((f) => f.name).join(', ')}`);

  let pct = 15;
  const timer = window.setInterval(() => {
    pct += 30;
    uploadFiles = uploadFiles.map((item) => {
      if (!incoming.some((inc) => inc.name === item.name)) return item;
      if (pct >= 100) return { ...item, progress: 100, state: 'Verified', tone: 'success' };
      return { ...item, progress: pct };
    });
    if (pct >= 100) {
      window.clearInterval(timer);
      for (const f of files) {
        const cleanName = f.name.includes('/') ? f.name : `custom/${f.name}`;
        if (!clusters[cId].manifests.some((m) => m.path === cleanName)) {
          clusters[cId].manifests = [
            ...clusters[cId].manifests,
            {
              path: cleanName,
              size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
              kind: 'UploadedManifest',
              content: `# Uploaded ${f.name}\napiVersion: keto.io/v1alpha1\nkind: WorkspaceTemplate\nmetadata:\n  name: ${f.name.replace(/\.[^.]+$/, '')}\n`
            }
          ];
        }
      }
      pushToast({ title: `Uploaded ${files.length} manifest(s)`, tone: 'success' });
    }
  }, 220);
}

export function uploadSampleManifest(): void {
  const sample = new File(
    ['apiVersion: keto.io/v1alpha1\nkind: WorkspaceTemplate\nmetadata:\n  name: vscode-rust\n'],
    `vscode-rust-${Math.floor(Math.random() * 90 + 10)}.yaml`,
    { type: 'text/yaml' }
  );
  uploadManifestFiles([sample]);
}

export function resetDemo(): void {
  clusters = cloneInitialClusters();
  activeClusterId = 'prod-eu';
  selectedHostByCluster = { 'prod-eu': 1002, 'staging-lab': 2001 };
  liveTicks = false;
  simulateApiFault = false;
  appendLog('info', 'demo', 'reset cluster state to defaults');
  pushToast({ title: 'Demo state reset', tone: 'info' });
}
