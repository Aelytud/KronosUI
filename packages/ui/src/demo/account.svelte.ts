// The signed-in account for the demo: profile, passkeys, sessions, tokens.
// Lives outside the page so the top bar shows the same name and avatar, and
// nothing resets when you navigate away and back.

export type PasskeyKind = 'security-key' | 'platform';

export interface Passkey {
  id: string;
  name: string;
  kind: PasskeyKind;
  added: number;
  lastUsed: number | null;
}

export interface AccountSession {
  id: string;
  kind: 'browser' | 'cli';
  client: string;
  os: string;
  ip: string;
  location: string;
  lastActive: number;
  current: boolean;
}

export interface ApiToken {
  id: string;
  name: string;
  prefix: string;
  scope: string;
  created: number;
  lastUsed: number | null;
  expires: number | null;
}

export interface SignInEvent {
  id: string;
  time: number;
  ok: boolean;
  method: 'passkey' | 'password' | 'token' | 'sso';
  ip: string;
  location: string;
  client: string;
  note?: string;
}

export interface Profile {
  displayName: string;
  username: string;
  email: string;
  timezone: string;
  clock: '24h' | '12h';
  defaultSite: string;
}

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const now = Date.now();

export const GROUPS = [
  { name: 'admins', grants: 'Full access to every site and to account settings of other users' },
  { name: 'ops', grants: 'Compute and network on fra-01 and lab-01, read access to edge' }
];

export const SCOPES = [
  { value: 'observe:read', label: 'observe:read', hint: 'Metrics, logs and alerts' },
  { value: 'compute:write', label: 'compute:write', hint: 'Deploy and manage hosts' },
  { value: 'edge:write', label: 'edge:write', hint: 'DNS and firewall rules' },
  { value: 'admin:*', label: 'admin:*', hint: 'Everything you can do' }
];

class AccountStore {
  profile = $state<Profile>({
    displayName: 'Elia',
    username: 'elia',
    email: 'alex@example.com',
    timezone: 'Europe/Zurich',
    clock: '24h',
    defaultSite: 'fra-01'
  });
  memberSince = now - 412 * DAY;

  requirePasskey = $state(true);
  signInAlerts = $state(true);
  reauth = $state('15m');
  recoveryGenerated = $state<number | null>(null);

  passkeys = $state<Passkey[]>([
    { id: 'pk-1', name: 'YubiKey 5C NFC', kind: 'security-key', added: now - 52 * DAY, lastUsed: now - 2 * HOUR },
    { id: 'pk-2', name: 'MacBook Pro Touch ID', kind: 'platform', added: now - 33 * DAY, lastUsed: now - 4 * MIN }
  ]);

  sessions = $state<AccountSession[]>([
    { id: 's-1', kind: 'browser', client: 'Chromium 131', os: 'Linux', ip: '10.10.20.44', location: 'Frankfurt, DE', lastActive: now, current: true },
    { id: 's-2', kind: 'browser', client: 'Safari 18', os: 'macOS 15', ip: '10.10.20.18', location: 'Frankfurt, DE', lastActive: now - 2 * HOUR, current: false },
    { id: 's-3', kind: 'cli', client: 'kronos CLI 0.4.2', os: 'fra-01 rack', ip: '10.10.10.5', location: 'fra-01', lastActive: now - 26 * HOUR, current: false },
    { id: 's-4', kind: 'browser', client: 'Firefox 133', os: 'Windows 11', ip: '91.64.12.200', location: 'Zürich, CH', lastActive: now - 5 * DAY, current: false }
  ]);

  tokens = $state<ApiToken[]>([
    { id: 't-1', name: 'GitLab CI deploy', prefix: 'krn_live_8f2a', scope: 'compute:write', created: now - 80 * DAY, lastUsed: now - 18 * MIN, expires: now + 86 * DAY },
    { id: 't-2', name: 'Grafana telemetry', prefix: 'krn_live_4c19', scope: 'observe:read', created: now - 160 * DAY, lastUsed: now - 4 * MIN, expires: now + 12 * DAY },
    { id: 't-3', name: 'Terraform provider', prefix: 'krn_live_1d7e', scope: 'edge:write', created: now - 30 * DAY, lastUsed: now - 6 * DAY, expires: null }
  ]);

  signIns = $state<SignInEvent[]>([
    { id: 'e-1', time: now - 4 * MIN, ok: true, method: 'passkey', ip: '10.10.20.44', location: 'Frankfurt, DE', client: 'Chromium on Linux' },
    { id: 'e-2', time: now - 3 * HOUR, ok: false, method: 'password', ip: '185.220.101.47', location: 'Unknown (Tor exit)', client: 'curl 8.5', note: 'Wrong password 3 times, blocked for 15 min' },
    { id: 'e-3', time: now - 26 * HOUR, ok: true, method: 'token', ip: '10.10.10.5', location: 'fra-01', client: 'kronos CLI' },
    { id: 'e-4', time: now - 5 * DAY, ok: true, method: 'sso', ip: '91.64.12.200', location: 'Zürich, CH', client: 'Firefox on Windows' }
  ]);

}

export const account = new AccountStore();
