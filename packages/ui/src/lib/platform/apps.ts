import type { AelytudAppEntry } from './types.js';

/** Local dev servers, used when no list is configured and the page runs on localhost. */
const DEV_APPS: AelytudAppEntry[] = [
  { id: 'autoland', name: 'Autoland', href: 'http://localhost:5305/', icon: 'home', description: 'Launcher', external: true },
  { id: 'homemanager', name: 'Homemanager', href: 'http://localhost:5302/', icon: 'home', description: 'Smart home', external: true },
  { id: 'halcyon', name: 'Halcyon', href: 'http://localhost:5303/', icon: 'server', description: 'Game servers', external: true },
  { id: 'keto', name: 'Keto', href: 'http://localhost:5304/', icon: 'server', description: 'Workspaces', external: true }
];

/**
 * The other Kronos apps for the menu under the app name. `config` is a JSON array of
 * `{ id, name, href, description? }`, usually the PUBLIC_KRONOS_APPS environment variable.
 * Without it the list is empty, except on localhost, where it points at the dev servers.
 */
export function kronosApps(config?: string | null): AelytudAppEntry[] {
  if (config) {
    try {
      const raw = JSON.parse(config) as Array<Partial<AelytudAppEntry>>;
      return raw
        .filter((a) => a.id && a.name && a.href)
        .map((a) => ({ id: a.id!, name: a.name!, href: a.href!, description: a.description, icon: a.icon ?? 'server', external: a.external ?? true }));
    } catch {
      return [];
    }
  }
  if (typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return DEV_APPS;
  return [];
}
