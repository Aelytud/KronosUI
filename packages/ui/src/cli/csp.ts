/** Content security policy shared by the apps, for `kit.csp` in svelte.config.js. */
type Directives = Record<string, string[]>;

const BASE: Directives = {
  'default-src': ['self'],
  'script-src': ['self'],
  'style-src': ['self', 'unsafe-inline'],
  // Avatar loads profile pictures from Gravatar.
  'img-src': ['self', 'data:', 'blob:', 'https://gravatar.com'],
  'font-src': ['self', 'data:'],
  'connect-src': ['self'],
  'object-src': ['none'],
  'base-uri': ['self'],
  'form-action': ['self']
};

/**
 * What the kit's components need, plus the sources an app adds per directive.
 * `mode: 'hash'` covers SvelteKit's inline start script.
 */
export function kronosCsp(extra: Directives = {}): { mode: 'hash'; directives: Directives } {
  const directives: Directives = { ...BASE };
  for (const [key, sources] of Object.entries(extra)) directives[key] = [...new Set([...(directives[key] ?? []), ...sources])];
  return { mode: 'hash', directives };
}
