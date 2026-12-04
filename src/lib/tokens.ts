export type KronosThemeId = 'graphite' | 'ink' | 'coal' | 'paper' | 'ash' | 'frost';

export interface KronosThemeMeta {
  id: KronosThemeId;
  name: string;
  mode: 'dark' | 'light';
  note: string;
}

export const KRONOS_THEMES: readonly KronosThemeMeta[] = [
  { id: 'graphite', name: 'Graphite', mode: 'dark', note: 'Warm charcoal, monochrome' },
  { id: 'ink', name: 'Ink', mode: 'dark', note: 'Neutral black, signal red' },
  { id: 'coal', name: 'Coal', mode: 'dark', note: 'Cool slate, ice blue' },
  { id: 'paper', name: 'Paper', mode: 'light', note: 'Warm paper, monochrome' },
  { id: 'ash', name: 'Ash', mode: 'light', note: 'Pale ash, crimson' },
  { id: 'frost', name: 'Frost', mode: 'light', note: 'Frost white, deep teal' }
] as const;

export const DEFAULT_KRONOS_THEME: KronosThemeId = 'graphite';
export const KRONOS_THEME_COOKIE = 'aelytud_theme';
export const KRONOS_THEME_STORAGE_KEY = 'aelytud_theme';

export function isKronosTheme(value: string | null | undefined): value is KronosThemeId {
  if (!value) return false;
  return KRONOS_THEMES.some((theme) => theme.id === value);
}

/**
 * Tiny inline script to embed in app.html `<head>` before stylesheets/render
 * so the correct theme is applied immediately without FOUC.
 */
export const KRONOS_THEME_INIT_SCRIPT = `(function(){try{var v=null;var m=document.cookie.match(/(?:^|; )aelytud_theme=([^;]+)/);if(m&&m[1])v=decodeURIComponent(m[1]);if(!v)v=localStorage.getItem('aelytud_theme');if(!v&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches)v='paper';var ok=['graphite','ink','coal','paper','ash','frost'];document.documentElement.dataset.theme=ok.indexOf(v)>=0?v:'graphite';}catch(_){document.documentElement.dataset.theme='graphite';}})();`;
