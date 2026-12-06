// Pages visited lately, newest first, for the sidebar's "Recents" group.
// Kept in localStorage so they survive reloads, as in Cloudflare's dashboard.

export interface Recent {
  href: string;
  label: string;
  /** Where the page lives: "fra-01 / Network". */
  sub: string;
}

const KEY = 'kronos-demo-recents';
const MAX = 5;

function load(): Recent[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.slice(0, MAX) : [];
  } catch {
    return [];
  }
}

class Recents {
  list = $state<Recent[]>(typeof localStorage === 'undefined' ? [] : load());

  /** A page already in the list keeps its place (only its text is refreshed), so the entry
   *  under the pointer never moves away after a click; new pages go on top. */
  visit(r: Recent): void {
    const i = this.list.findIndex((x) => x.href === r.href);
    if (i >= 0) {
      const cur = this.list[i]!;
      if (cur.label === r.label && cur.sub === r.sub) return;
      this.list = this.list.map((x, j) => (j === i ? r : x));
    } else {
      this.list = [r, ...this.list].slice(0, MAX);
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(this.list));
    } catch {
      /* ignore */
    }
  }
}

export const recents = new Recents();
