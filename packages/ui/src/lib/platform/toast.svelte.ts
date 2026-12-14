import type { ToastItem } from './types.js';

export interface ToastState extends ToastItem {
  /** Set while the exit animation runs. */
  leaving: boolean;
  /** Paused while the pointer is over the toast or focus is inside it. */
  paused: boolean;
}

const EXIT_MS = 160;
let counter = 1;
const toastList = $state<ToastState[]>([]);

/** A toast after it was shown: kept so the notification list in the sidebar can show it again. */
export interface ToastRecord {
  id: string;
  title: string;
  description?: string;
  tone?: ToastItem['tone'];
  /** Epoch ms. */
  time: number;
  read: boolean;
}
const HISTORY_MAX = 50;
const history = $state<ToastRecord[]>([]);

/** Toasts shown in this session, newest first. */
export function getToastHistory(): readonly ToastRecord[] {
  return history;
}
export function markToastsRead(): void {
  for (const h of history) h.read = true;
}
export function removeToastRecord(id: string): void {
  const i = history.findIndex((h) => h.id === id);
  if (i >= 0) history.splice(i, 1);
}
export function clearToastHistory(): void {
  history.splice(0, history.length);
}
const timers = new Map<string, { handle: number; endsAt: number; remaining: number }>();

export function getToasts(): readonly ToastState[] {
  return toastList;
}

function arm(id: string, ms: number): void {
  if (typeof window === 'undefined') return;
  const handle = window.setTimeout(() => dismissToast(id), ms);
  timers.set(id, { handle, endsAt: Date.now() + ms, remaining: ms });
}

export function dismissToast(id: string): void {
  const toast = toastList.find((t) => t.id === id);
  if (!toast || toast.leaving) return;
  const timer = timers.get(id);
  if (timer) window.clearTimeout(timer.handle);
  timers.delete(id);
  toast.leaving = true;
  window.setTimeout(() => {
    const index = toastList.findIndex((t) => t.id === id);
    if (index >= 0) toastList.splice(index, 1);
  }, EXIT_MS);
}

/** Stops the countdown, e.g. while the pointer rests on the toast. */
export function pauseToast(id: string): void {
  const timer = timers.get(id);
  const toast = toastList.find((t) => t.id === id);
  if (!timer || !toast || toast.paused) return;
  window.clearTimeout(timer.handle);
  timer.remaining = Math.max(0, timer.endsAt - Date.now());
  toast.paused = true;
}

export function resumeToast(id: string): void {
  const timer = timers.get(id);
  const toast = toastList.find((t) => t.id === id);
  if (!timer || !toast || !toast.paused) return;
  toast.paused = false;
  // At least a second to read, so leaving the toast never closes it under the pointer.
  arm(id, Math.max(1000, timer.remaining));
}

export function pushToast(input: Omit<ToastItem, 'id'>): string {
  const id = `k-toast-${counter++}`;
  const durationMs = input.durationMs ?? 4500;
  toastList.push({ ...input, id, durationMs, leaving: false, paused: false });
  history.unshift({ id, title: input.title, description: input.description, tone: input.tone, time: Date.now(), read: false });
  if (history.length > HISTORY_MAX) history.length = HISTORY_MAX;
  // At most four on screen; the oldest goes first.
  const live = toastList.filter((t) => !t.leaving);
  if (live.length > 4) dismissToast(live[0]!.id);
  if (durationMs > 0) arm(id, durationMs);
  return id;
}

/**
 * A toast for an action that already happened and can be taken back:
 * "Record deleted · Undo". Undo runs `undo` and closes the toast.
 */
export function pushUndo(title: string, undo: () => void, description?: string): string {
  return pushToast({ title, description, actionLabel: 'Undo', onAction: undo, durationMs: 6000 });
}
