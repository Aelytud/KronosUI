export type KronosThemeId = 'true-dark' | 'dark' | 'light';

export interface KronosThemeMeta {
  id: KronosThemeId;
  name: string;
  mode: 'dark' | 'light';
  note: string;
}

export const KRONOS_THEMES: readonly KronosThemeMeta[] = [
  { id: 'true-dark', name: 'True dark', mode: 'dark', note: 'Pure black, for OLED screens and dim rooms' },
  { id: 'dark', name: 'Dark', mode: 'dark', note: 'Blue-grey slate, easier on long sessions' },
  { id: 'light', name: 'Light', mode: 'light', note: 'White cards on grey' }
] as const;

export const DEFAULT_KRONOS_THEME: KronosThemeId = 'true-dark';
export const KRONOS_THEME_COOKIE = 'aelytud_theme';
export const KRONOS_THEME_STORAGE_KEY = 'aelytud_theme';

/** Ids used before the themes were named by look instead of by origin. */
export const LEGACY_THEME_IDS: Record<string, KronosThemeId> = {
  'cf-dark': 'true-dark',
  'cf-light': 'light',
  'unifi-dark': 'dark',
  'unifi-light': 'light'
};

export function migrateThemeId(value: string | null | undefined): string | null | undefined {
  return value && Object.hasOwn(LEGACY_THEME_IDS, value) ? LEGACY_THEME_IDS[value] : value;
}

export function isKronosTheme(value: string | null | undefined): value is KronosThemeId {
  if (!value) return false;
  return KRONOS_THEMES.some((theme) => theme.id === value);
}

/**
 * Tiny inline script to embed in app.html `<head>` before stylesheets/render
 * so the correct theme is applied immediately without FOUC.
 */
export const KRONOS_THEME_INIT_SCRIPT = `(function(){try{var v=null;var m=document.cookie.match(/(?:^|; )aelytud_theme=([^;]+)/);if(m&&m[1])v=decodeURIComponent(m[1]);if(!v)v=localStorage.getItem('aelytud_theme');var L={'cf-dark':'true-dark','cf-light':'light','unifi-dark':'dark','unifi-light':'light'};if(v&&L[v])v=L[v];if(!v&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches)v='light';var ok=['true-dark','dark','light'];document.documentElement.dataset.theme=ok.indexOf(v)>=0?v:'true-dark';}catch(_){document.documentElement.dataset.theme='true-dark';}})();`;
