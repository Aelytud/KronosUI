import { untrack } from 'svelte';

export interface HotkeyRegistration {
  id: number;
  combo: string;
  label?: string;
  group?: string;
  steps: string[];
  inInput: boolean;
  when?: () => boolean;
  handler: (event: KeyboardEvent) => void;
}

export interface HotkeyOptions {
  label?: string;
  group?: string;
  inInput?: boolean;
  when?: () => boolean;
}

const KEYMAP: Record<string, string> = {
  escape: 'esc',
  ' ': 'space',
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
  return: 'enter',
  del: 'delete'
};

export function detectIsMac(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform ?? navigator.platform ?? navigator.userAgent;
  return /mac|iphone|ipad/i.test(platform);
}

export const isMac = detectIsMac();

function normalizeStep(step: string): string {
  const parts = step
    .toLowerCase()
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  let key = parts.pop() ?? '';
  if (key === '') key = '+';
  const mods = (['mod', 'alt', 'shift'] as const).filter((m) => parts.includes(m));
  return [...mods, KEYMAP[key] ?? key].join('+');
}

export function parseCombo(combo: string): string[] {
  return combo
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(normalizeStep);
}

function eventToStep(event: KeyboardEvent): string {
  const raw = (event.key || '').toLowerCase();
  const key = KEYMAP[raw] ?? raw;
  const mods: string[] = [];
  if (isMac ? event.metaKey : event.ctrlKey) mods.push('mod');
  if (event.altKey) mods.push('alt');
  if (event.shiftKey && key.length > 1) mods.push('shift');
  return [...mods, key].join('+');
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return /^(INPUT|TEXTAREA|SELECT)$/i.test(target.tagName);
}

let nextId = 1;
// Plain array: registering from inside an $effect must not make that effect
// depend on the registry. `version` lets ShortcutHelp re-read it reactively.
const registry: HotkeyRegistration[] = [];
let version = $state(0);
const bump = () => untrack(() => (version += 1));
let pendingStep: string | null = null;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
let listenerAttached = false;

function ensureListener(): void {
  if (listenerAttached || typeof document === 'undefined') return;
  listenerAttached = true;

  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;

    const step = eventToStep(event);
    const inField = isTypingTarget(event.target);
    const activeList = registry
      .slice()
      .reverse()
      .filter((hk) => !hk.when || hk.when());

    const allowed = (hk: HotkeyRegistration, s: string): boolean =>
      !inField || hk.inInput || s.startsWith('mod+') || s === 'esc';

    if (pendingStep) {
      const first = pendingStep;
      pendingStep = null;
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        pendingTimer = null;
      }
      for (const hk of activeList) {
        if (hk.steps.length === 2 && hk.steps[0] === first && hk.steps[1] === step) {
          event.preventDefault();
          hk.handler(event);
          return;
        }
      }
    }

    for (const hk of activeList) {
      if (hk.steps.length === 1 && hk.steps[0] === step && allowed(hk, step)) {
        event.preventDefault();
        hk.handler(event);
        return;
      }
    }

    if (!inField && activeList.some((hk) => hk.steps.length === 2 && hk.steps[0] === step)) {
      pendingStep = step;
      pendingTimer = setTimeout(() => {
        pendingStep = null;
        pendingTimer = null;
      }, 900);
    }
  });
}

export function registerHotkey(
  combo: string | undefined | null,
  handler: (event: KeyboardEvent) => void,
  options: HotkeyOptions = {}
): () => void {
  if (!combo) return () => {};
  ensureListener();

  const entry: HotkeyRegistration = {
    id: nextId++,
    combo,
    label: options.label,
    group: options.group,
    steps: parseCombo(combo),
    inInput: Boolean(options.inInput),
    when: options.when,
    handler
  };
  registry.push(entry);
  bump();

  return () => {
    const idx = registry.indexOf(entry);
    if (idx >= 0) {
      registry.splice(idx, 1);
      bump();
    }
  };
}

export function getRegisteredHotkeys(): readonly HotkeyRegistration[] {
  void version;
  return registry.slice();
}
