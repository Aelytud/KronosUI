import type { RailIconName } from '$lib';

export interface Page {
  label: string;
  href: string;
  icon: RailIconName;
  shortcut?: string;
}

export interface Area {
  id: string;
  name: string;
  icon: RailIconName;
  href: string;
  pages: Page[];
}

// The rail picks an area; the sidebar lists the pages inside it.
export const AREAS: Area[] = [
  {
    id: 'overview',
    name: 'Overview',
    icon: 'home',
    href: '/',
    pages: [{ label: 'Overview', href: '/', icon: 'home', shortcut: 'g o' }]
  },
  {
    id: 'network',
    name: 'Network',
    icon: 'network',
    href: '/network',
    pages: [
      { label: 'Devices', href: '/network', icon: 'router', shortcut: 'g n' },
      { label: 'Clients', href: '/network/clients', icon: 'users', shortcut: 'g c' },
      { label: 'Topology', href: '/network/topology', icon: 'git-branch', shortcut: 'g t' }
    ]
  },
  {
    id: 'compute',
    name: 'Compute',
    icon: 'server',
    href: '/compute',
    pages: [
      { label: 'Hosts', href: '/compute', icon: 'server', shortcut: 'g h' },
      { label: 'Deploy', href: '/compute/deploy', icon: 'upload', shortcut: 'g d' }
    ]
  },
  {
    id: 'edge',
    name: 'Edge',
    icon: 'shield',
    href: '/edge',
    pages: [
      { label: 'Analytics', href: '/edge', icon: 'chart-line', shortcut: 'g e' },
      { label: 'DNS', href: '/edge/dns', icon: 'globe' },
      { label: 'Security events', href: '/edge/security', icon: 'shield-check' },
      { label: 'Zone settings', href: '/edge/settings', icon: 'sliders' }
    ]
  },
  {
    id: 'observe',
    name: 'Observe',
    icon: 'activity',
    href: '/observe',
    pages: [
      { label: 'Alerts', href: '/observe', icon: 'bell', shortcut: 'g a' },
      { label: 'Logs', href: '/observe/logs', icon: 'file-text', shortcut: 'g l' }
    ]
  }
];

export function areaOf(path: string): Area | undefined {
  if (path === '/') return AREAS[0];
  return AREAS.slice(1).find((a) => path === a.href || path.startsWith(a.href + '/'));
}
