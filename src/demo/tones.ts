import type { Tone } from '$lib';
import type { AlertRule, DeviceState, HostState } from './types.js';

export const HOST_TONE: Record<HostState, Tone | undefined> = {
  Running: 'success',
  Degraded: 'warning',
  Failed: 'danger',
  Stopped: undefined,
  Booting: 'info',
  Stopping: 'info',
  Reconciling: 'info'
};

export const DEVICE_TONE: Record<DeviceState, Tone | undefined> = {
  online: 'success',
  offline: 'danger',
  updating: 'info',
  restarting: 'info',
  adopting: 'info'
};

export const DEVICE_WORD: Record<DeviceState, string> = {
  online: 'Online',
  offline: 'Offline',
  updating: 'Updating',
  restarting: 'Restarting',
  adopting: 'Adopting'
};

export const ALERT_TONE: Record<AlertRule['state'], Tone | undefined> = {
  firing: 'danger',
  pending: 'warning',
  normal: 'success',
  silenced: undefined
};

export const ALERT_WORD: Record<AlertRule['state'], string> = {
  firing: 'Firing',
  pending: 'Pending',
  normal: 'Normal',
  silenced: 'Silenced'
};

export const SEVERITY_TONE: Record<AlertRule['severity'], Tone | undefined> = {
  critical: 'danger',
  warning: 'warning',
  info: 'info'
};

export function signalTone(dbm: number | undefined): Tone | undefined {
  if (dbm === undefined) return undefined;
  if (dbm >= -60) return 'success';
  if (dbm >= -75) return undefined;
  return 'warning';
}

export function signalWord(dbm: number | undefined): string {
  if (dbm === undefined) return '–';
  if (dbm >= -55) return 'Excellent';
  if (dbm >= -65) return 'Good';
  if (dbm >= -75) return 'Fair';
  return 'Poor';
}

/** States that are on their way somewhere: shown with a spinning glyph. */
export const HOST_BUSY = new Set<HostState>(['Booting', 'Stopping', 'Reconciling']);
export const DEVICE_BUSY = new Set<DeviceState>(['updating', 'restarting', 'adopting']);

/** A firing alert takes its rule's severity: an info rule firing is not red. */
export function alertTone(a: Pick<AlertRule, 'state' | 'severity'>): Tone | undefined {
  return a.state === 'firing' ? SEVERITY_TONE[a.severity] : ALERT_TONE[a.state];
}
