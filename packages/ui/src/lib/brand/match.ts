import { BRAND_ICONS } from './icons.generated.js';
import type { BrandIcon } from './types.js';

export type { BrandIcon };
export { BRAND_ICONS };

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');

const index = new Map<string, BrandIcon>();
for (const icon of BRAND_ICONS) {
  for (const key of [icon.slug, norm(icon.title), ...icon.aliases]) if (!index.has(key)) index.set(key, icon);
}

export function brandIcon(slug: string | null | undefined): BrandIcon | null {
  return slug ? (index.get(slug) ?? null) : null;
}

/**
 * Finds the logo for an app from what is known about it, best guess first:
 *   1. the name as a whole ("Home Assistant", "paperless-ngx"),
 *   2. the first label of the host ("jellyfin.home.lan", "git.example" stays unmatched),
 *   3. any word of the name ("Grafana Cloud", "Proxmox node 2"),
 *   4. the slug or tags, if given.
 * Returns null rather than a wrong logo: a neutral mark is better than a misleading one.
 */
export function matchBrandIcon(app: { name: string; url?: string | null; slug?: string | null; tags?: string[] }): BrandIcon | null {
  const tries: string[] = [norm(app.name)];
  if (app.url) {
    try {
      const host = new URL(app.url).hostname;
      if (!/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
        const labels = host.split('.');
        tries.push(norm(labels[0] ?? ''));
        // Second-level brand domains: dash.cloudflare.com, github.com
        if (labels.length >= 2) tries.push(norm(labels[labels.length - 2] ?? ''));
      }
    } catch {
      // not a URL; ignore
    }
  }
  for (const word of app.name.split(/[\s\-_/.]+/)) if (word.length >= 4) tries.push(norm(word));
  if (app.slug) tries.push(norm(app.slug));
  for (const t of app.tags ?? []) tries.push(norm(t));
  for (const key of tries) {
    const hit = key ? index.get(key) : undefined;
    if (hit) return hit;
  }
  return null;
}

/** Brand colour, or null when it would disappear on the given background (black or white marks). */
export function brandColor(icon: BrandIcon, theme: 'light' | 'dark'): string | null {
  const n = parseInt(icon.hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (theme === 'dark' && lum < 0.3) return null;
  if (theme === 'light' && lum > 0.85) return null;
  return icon.hex;
}
