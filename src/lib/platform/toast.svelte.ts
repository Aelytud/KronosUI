import type { ToastItem } from './types.js';

let counter = 1;
const toastList = $state<ToastItem[]>([]);

export function getToasts(): readonly ToastItem[] {
  return toastList;
}

export function dismissToast(id: string): void {
  const index = toastList.findIndex((t) => t.id === id);
  if (index >= 0) {
    toastList.splice(index, 1);
  }
}

export function pushToast(input: Omit<ToastItem, 'id'>): string {
  const id = `k-toast-${counter++}`;
  const durationMs = input.durationMs ?? 4500;
  toastList.push({ ...input, id });

  if (durationMs > 0 && typeof window !== 'undefined') {
    window.setTimeout(() => {
      dismissToast(id);
    }, durationMs);
  }
  return id;
}
