import type { LogLine } from './types.js';

/*
 * The filter behind every log view. One search field understands:
 *   disk full            both words, anywhere in the line
 *   "disk full"          the exact phrase
 *   -heartbeat           lines without the word
 *   /timeout \d+ms/      a regular expression
 *   level:warn           warnings and errors (level:=warn for warnings only)
 *   source:zigbee        the source contains "zigbee"; -source:nut leaves one out
 */
export type LogLevel = NonNullable<LogLine['level']>;
export const LOG_LEVELS: LogLevel[] = ['debug', 'info', 'warn', 'error'];

export interface LogTerm {
  kind: 'text' | 'regex' | 'level' | 'source';
  value: string;
  not: boolean;
  /** level:=warn, source:=nut: exactly this one. */
  exact?: boolean;
  re?: RegExp;
}
export interface LogQuery {
  terms: LogTerm[];
  /** Set when a /pattern/ does not compile; the term is ignored until it does. */
  error?: string;
}

export function parseLogQuery(input: string): LogQuery {
  const terms: LogTerm[] = [];
  let error: string | undefined;
  const re = /(-)?(?:(level|source):(=)?(?:"([^"]*)"|(\S*))|"([^"]*)"|\/((?:\\.|[^/\\])+)\/|(\S+))/g;
  for (const m of input.matchAll(re)) {
    const not = Boolean(m[1]);
    if (m[2]) {
      const value = (m[4] ?? m[5] ?? '').toLowerCase();
      if (value) terms.push({ kind: m[2] as 'level' | 'source', value, not, exact: Boolean(m[3]) });
    } else if (m[7] !== undefined) {
      try {
        terms.push({ kind: 'regex', value: m[7], not, re: new RegExp(m[7], 'i') });
      } catch {
        error = `/${m[7]}/ is not a valid pattern`;
      }
    } else {
      const value = (m[6] ?? m[8] ?? '').toLowerCase();
      // A lone minus is a filter being typed, not a word to look for.
      if (value && !(value === '-' && !m[6])) terms.push({ kind: 'text', value, not });
    }
  }
  return { terms, error };
}

export function levelOf(line: LogLine): LogLevel {
  return line.level ?? 'info';
}

export function matchesLog(line: LogLine, query: LogQuery): boolean {
  if (!query.terms.length) return true;
  const src = (line.source ?? 'system').toLowerCase();
  const text = `${src} ${line.msg}`.toLowerCase();
  return query.terms.every((t) => {
    let hit: boolean;
    if (t.kind === 'level') {
      const want = LOG_LEVELS.findIndex((l) => l === t.value || l.startsWith(t.value) || (l === 'warn' && t.value === 'warning'));
      const have = LOG_LEVELS.indexOf(levelOf(line));
      hit = want === -1 ? false : t.exact || t.not ? have === want : have >= want;
    } else if (t.kind === 'source') hit = t.exact ? src === t.value : src.includes(t.value);
    else if (t.kind === 'regex') hit = t.re!.test(line.msg);
    else hit = text.includes(t.value);
    return hit !== t.not;
  });
}

/** The message split around everything the query looks for, so matches can be marked. */
export function markLog(msg: string, query: LogQuery): { text: string; hit: boolean }[] {
  const ranges: [number, number][] = [];
  const lower = msg.toLowerCase();
  for (const t of query.terms) {
    if (t.not) continue;
    if (t.kind === 'text') for (let i = lower.indexOf(t.value); i !== -1; i = lower.indexOf(t.value, i + t.value.length)) ranges.push([i, i + t.value.length]);
    else if (t.kind === 'regex') for (const m of msg.matchAll(new RegExp(t.re!.source, 'gi'))) if (m[0]) ranges.push([m.index, m.index + m[0].length]);
  }
  if (!ranges.length) return [{ text: msg, hit: false }];
  ranges.sort((a, b) => a[0] - b[0]);
  const out: { text: string; hit: boolean }[] = [];
  let at = 0;
  for (const [from, to] of ranges) {
    if (to <= at) continue;
    if (from > at) out.push({ text: msg.slice(at, from), hit: false });
    out.push({ text: msg.slice(Math.max(from, at), to), hit: true });
    at = to;
  }
  if (at < msg.length) out.push({ text: msg.slice(at), hit: false });
  return out;
}

/** Adds, or takes out again, one `source:` / `-source:` term in a query string. */
export function toggleLogTerm(query: string, kind: 'source' | 'level', value: string, not = false): string {
  const quoted = /\s/.test(value) ? `"${value}"` : value;
  const term = `${not ? '-' : ''}${kind}:=${quoted}`;
  const parts: string[] = query.match(/-?(?:level|source):=?(?:"[^"]*"|\S*)|-?"[^"]*"|\/(?:\\.|[^/\\])+\/|\S+/g) ?? [];
  if (parts.includes(term)) return parts.filter((p) => p !== term).join(' ');
  // One source at a time reads as "only this one"; leaving out adds up.
  return [...parts.filter((p) => not || !p.startsWith(`${kind}:`)), term].join(' ');
}

export interface LogBucket {
  from: number;
  to: number;
  counts: Record<LogLevel, number>;
  total: number;
}

/** Lines per time slice, for the bars above the list. Lines without `at` are left out. */
export function bucketLogs(lines: LogLine[], buckets = 60, range?: [number, number]): LogBucket[] {
  const timed = lines.filter((l) => l.at !== undefined);
  if (!timed.length) return [];
  let min = range?.[0] ?? Infinity;
  let max = range?.[1] ?? -Infinity;
  if (!range) for (const l of timed) { min = Math.min(min, l.at!); max = Math.max(max, l.at!); }
  const step = Math.max(1000, Math.ceil((max - min + 1) / buckets));
  const out: LogBucket[] = Array.from({ length: buckets }, (_, i) => ({ from: min + i * step, to: min + (i + 1) * step, counts: { debug: 0, info: 0, warn: 0, error: 0 }, total: 0 }));
  for (const l of timed) {
    const b = out[Math.floor((l.at! - min) / step)];
    if (!b) continue;
    b.counts[levelOf(l)] += 1;
    b.total += 1;
  }
  return out;
}

export function logsToText(lines: LogLine[]): string {
  return lines.map((l) => `${l.at ? new Date(l.at).toISOString() : l.time} ${levelOf(l).toUpperCase().padEnd(5)} ${l.source ?? 'system'} ${l.msg}`).join('\n');
}
