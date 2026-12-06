<script lang="ts" module>
  const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const RANGES: [number, number][] = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]];

  /** Expands one cron field to the set of values it matches, or null if invalid. */
  function expand(field: string, [lo, hi]: [number, number]): Set<number> | null {
    const out = new Set<number>();
    for (const part of field.split(',')) {
      const m = /^(\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/.exec(part.trim());
      if (!m) return null;
      const step = m[4] ? Number(m[4]) : 1;
      const a = m[1] === '*' ? lo : Number(m[2]);
      const b = m[1] === '*' ? hi : m[3] ? Number(m[3]) : m[4] ? hi : a;
      if (a < lo || b > hi || a > b || step < 1) return null;
      for (let v = a; v <= b; v += step) out.add(v);
    }
    return out;
  }

  /** Parses a five-field cron expression; null when any field is invalid. */
  export function parseCron(expr: string): Set<number>[] | null {
    const f = expr.trim().split(/\s+/);
    if (f.length !== 5) return null;
    const sets = f.map((x, i) => expand(x, RANGES[i]!));
    return sets.every(Boolean) ? (sets as Set<number>[]) : null;
  }

  /** The next `count` times the expression fires after `from`. */
  export function nextRuns(expr: string, count = 3, from = Date.now()): Date[] {
    const s = parseCron(expr);
    if (!s) return [];
    const [mi, h, dom, mon, dow] = s;
    const domAll = dom!.size === 31;
    const dowAll = dow!.size === 7;
    const out: Date[] = [];
    const d = new Date(from);
    d.setSeconds(0, 0);
    d.setMinutes(d.getMinutes() + 1);
    // Walk minute by minute but skip whole hours and days that cannot match.
    for (let guard = 0; guard < 600000 && out.length < count; guard++) {
      const dayOk = domAll && dowAll ? true : domAll ? dow!.has(d.getDay()) : dowAll ? dom!.has(d.getDate()) : dom!.has(d.getDate()) || dow!.has(d.getDay());
      if (!mon!.has(d.getMonth() + 1) || !dayOk) {
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() + 1);
        continue;
      }
      if (!h!.has(d.getHours())) {
        d.setMinutes(0);
        d.setHours(d.getHours() + 1);
        continue;
      }
      if (mi!.has(d.getMinutes())) out.push(new Date(d));
      d.setMinutes(d.getMinutes() + 1);
    }
    return out;
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

  /** Plain English for the common shapes; falls back to the raw fields. */
  export function describeCron(expr: string): string {
    const f = expr.trim().split(/\s+/);
    const s = parseCron(expr);
    if (!s) return 'Not a valid schedule';
    const [mi, h, dom, mon, dow] = f as [string, string, string, string, string];
    let when: string;
    const stepMin = /^\*\/(\d+)$/.exec(mi);
    const stepH = /^\*\/(\d+)$/.exec(h);
    if (mi === '*' && h === '*') when = 'Every minute';
    else if (stepMin && h === '*') when = `Every ${stepMin[1]} minutes`;
    else if (/^\d+$/.test(mi) && h === '*') when = `Every hour at :${pad(Number(mi))}`;
    else if (/^\d+$/.test(mi) && stepH) when = `Every ${stepH[1]} hours at :${pad(Number(mi))}`;
    else if (/^\d+$/.test(mi) && /^[\d,]+$/.test(h)) when = `At ${list(h.split(',').map((x) => `${pad(Number(x))}:${pad(Number(mi))}`))}`;
    else when = `At minute ${mi}, hour ${h}`;
    const parts = [when];
    if (dow !== '*') {
      const r = /^(\d)-(\d)$/.exec(dow);
      parts.push(r ? `${DOW[Number(r[1])]} to ${DOW[Number(r[2])]}` : `on ${list([...s[4]!].sort().map((d) => DOW[d]!))}`);
    }
    if (dom !== '*') parts.push(`on day ${list([...s[2]!].sort((a, b) => a - b).map(String))} of the month`);
    if (mon !== '*') parts.push(`in ${list([...s[3]!].sort((a, b) => a - b).map((m) => MON[m - 1]!))}`);
    if (dow === '*' && dom === '*' && mon === '*' && !/^\*|\//.test(h) && h !== '*') parts.push('every day');
    return parts.join(' ');
  }
</script>

<script lang="ts">
  import Icon from './Icon.svelte';

  /**
   * A cron schedule in five fields, with presets, a plain-English reading
   * and the next three runs, so nobody has to guess what "0 4 * * 1" does.
   */
  interface Props {
    value: string;
    onchange?: (value: string) => void;
    label?: string;
    presets?: { label: string; value: string }[];
    /** Format for the next runs; defaults to weekday, date and time. */
    formatRun?: (d: Date) => string;
    class?: string;
  }

  let {
    value = $bindable(),
    onchange,
    label = 'Schedule',
    presets = [
      { label: 'Every 15 min', value: '*/15 * * * *' },
      { label: 'Hourly', value: '0 * * * *' },
      { label: 'Daily 04:00', value: '0 4 * * *' },
      { label: 'Weekly', value: '0 4 * * 1' },
      { label: 'Monthly', value: '0 4 1 * *' }
    ],
    formatRun = (d) => d.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
    class: className = ''
  }: Props = $props();

  const NAMES = ['Minute', 'Hour', 'Day', 'Month', 'Weekday'];
  const uid = $props.id();
  const fields = $derived.by(() => {
    const f = value.trim().split(/\s+/);
    return Array.from({ length: 5 }, (_, i) => f[i] ?? '*');
  });
  const fieldOk = $derived(fields.map((f, i) => expand(f, RANGES[i]!) !== null));
  const valid = $derived(parseCron(value) !== null);
  const runs = $derived(valid ? nextRuns(value, 3) : []);

  function setField(i: number, v: string): void {
    const f = [...fields];
    f[i] = v.replace(/\s+/g, '') || '*';
    value = f.join(' ');
    onchange?.(value);
  }
  function setAll(v: string): void {
    value = v;
    onchange?.(v);
  }
</script>

<div class={['u-cron', !valid && 'is-invalid', className].filter(Boolean).join(' ')}>
  <div class="u-cron-top">
    <span class="u-cron-label" id="{uid}-l">{label}</span>
    <div class="u-cron-presets" role="group" aria-labelledby="{uid}-l">
      {#each presets as p (p.value)}
        <button type="button" class:is-on={p.value === value.trim()} aria-pressed={p.value === value.trim()} onclick={() => setAll(p.value)}>{p.label}</button>
      {/each}
    </div>
  </div>
  <div class="u-cron-fields">
    {#each NAMES as n, i (n)}
      <label class:is-bad={!fieldOk[i]}>
        <input
          value={fields[i]}
          spellcheck="false"
          autocomplete="off"
          aria-label={n}
          aria-invalid={!fieldOk[i]}
          onchange={(e) => setField(i, (e.currentTarget as HTMLInputElement).value)}
        />
        <span>{n}</span>
      </label>
    {/each}
  </div>
  <div class="u-cron-read" aria-live="polite">
    {#if valid}
      <Icon name="clock" size={14} />
      <span class="u-cron-desc">{describeCron(value)}</span>
    {:else}
      <Icon name="alert-triangle" size={14} />
      <span class="u-cron-desc">Not a valid schedule. Each field takes a number, *, a range (1-5), a list (1,3) or a step (*/15).</span>
    {/if}
  </div>
  {#if runs.length}
    <ol class="u-cron-next" aria-label="Next runs">
      {#each runs as r, i (r.getTime())}
        <li><span>{i === 0 ? 'Next' : 'Then'}</span>{formatRun(r)}</li>
      {/each}
    </ol>
  {/if}
</div>
