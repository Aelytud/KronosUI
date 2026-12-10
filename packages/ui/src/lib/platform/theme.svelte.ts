import {
  DEFAULT_KRONOS_THEME,
  KRONOS_THEME_COOKIE,
  KRONOS_THEME_STORAGE_KEY,
  KRONOS_THEMES,
  isKronosTheme,
  migrateThemeId,
  type KronosThemeId
} from '../tokens.js';

export interface InitThemeOptions {
  cookieDomain?: string;
  preferredTheme?: string | null;
}

const DARK_THEME_STORAGE_KEY = 'aelytud_dark_theme';

let currentTheme = $state<KronosThemeId>(DEFAULT_KRONOS_THEME);
let lastDarkTheme = $state<KronosThemeId>(DEFAULT_KRONOS_THEME);
let configuredCookieDomain: string | undefined;

export function isDarkTheme(theme: KronosThemeId): boolean {
  return theme !== 'light';
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]+)`));
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name: string, value: string, domain?: string): void {
  if (typeof document === 'undefined') return;
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'Max-Age=31536000',
    'SameSite=Lax'
  ];
  if (domain) {
    parts.push(`Domain=${domain}`);
  }
  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    parts.push('Secure');
  }
  document.cookie = parts.join('; ');
}

function applyThemeToDom(theme: KronosThemeId): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
}

export function getKronosTheme(): KronosThemeId {
  return currentTheme;
}

export function setKronosTheme(theme: KronosThemeId, cookieDomain?: string): void {
  currentTheme = theme;
  if (isDarkTheme(theme)) {
    lastDarkTheme = theme;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(DARK_THEME_STORAGE_KEY, theme);
      } catch {
        // ignore storage errors
      }
    }
  }
  applyThemeToDom(theme);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(KRONOS_THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage quota / private mode errors
    }
  }
  writeCookie(KRONOS_THEME_COOKIE, theme, cookieDomain ?? configuredCookieDomain);
}

export function toggleLightDark(cookieDomain?: string): KronosThemeId {
  const next: KronosThemeId = currentTheme === 'light' ? lastDarkTheme : 'light';
  setKronosTheme(next, cookieDomain);
  return next;
}

export function initKronosTheme(options: InitThemeOptions = {}): KronosThemeId {
  configuredCookieDomain = options.cookieDomain;

  let resolved: KronosThemeId = DEFAULT_KRONOS_THEME;
  const domTheme =
    typeof document !== 'undefined' ? document.documentElement.dataset.theme : undefined;
  const cookieTheme = migrateThemeId(readCookie(KRONOS_THEME_COOKIE));
  const storageTheme = migrateThemeId(
    typeof localStorage !== 'undefined' ? localStorage.getItem(KRONOS_THEME_STORAGE_KEY) : null
  );

  if (isKronosTheme(options.preferredTheme)) {
    resolved = options.preferredTheme;
  } else if (isKronosTheme(cookieTheme)) {
    resolved = cookieTheme;
  } else if (isKronosTheme(storageTheme)) {
    resolved = storageTheme;
  } else if (isKronosTheme(domTheme)) {
    resolved = domTheme;
  } else if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: light)').matches
  ) {
    resolved = 'light';
  }

  const savedDark = typeof localStorage !== 'undefined' ? localStorage.getItem(DARK_THEME_STORAGE_KEY) : null;
  if (isKronosTheme(savedDark) && isDarkTheme(savedDark)) {
    lastDarkTheme = savedDark;
  }
  if (isDarkTheme(resolved)) {
    lastDarkTheme = resolved;
  }

  currentTheme = resolved;
  applyThemeToDom(resolved);
  return resolved;
}

export { KRONOS_THEMES, type KronosThemeId };
