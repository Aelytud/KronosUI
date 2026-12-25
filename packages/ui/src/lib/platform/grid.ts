/*
 * Where cards of `DashboardGrid` stand when each has a place of its own. Plain functions on grid
 * units, so a drag can try a place before it is taken.
 */

export interface GridSlot {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface GridCard {
  id: string;
  /** Without a place the card takes the first free one. */
  x?: number;
  y?: number;
  w: number;
  h: number;
}
export interface GridPlaceOptions {
  /** Cards move up into free space, so no holes stay. */
  gravity?: boolean;
  /** The card being moved or resized: the others make room for it. */
  first?: string;
}

const hits = (a: GridSlot, b: GridSlot): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const shareColumn = (a: GridSlot, b: GridSlot): boolean => a.x < b.x + b.w && b.x < a.x + a.w;

/** Gives every card a place inside the columns where it covers no other one. */
export function placeCards(cards: GridCard[], columns: number, { gravity = true, first }: GridPlaceOptions = {}): Map<string, GridSlot> {
  const out = new Map<string, GridSlot>();
  const taken: GridSlot[] = [];
  const isFree = (s: GridSlot) => !taken.some((t) => hits(s, t));
  const put = (id: string, s: GridSlot) => {
    out.set(id, s);
    taken.push(s);
  };
  const fit = (c: GridCard): GridSlot => {
    const w = Math.max(1, Math.min(c.w, columns));
    return { x: Math.max(0, Math.min(c.x ?? 0, columns - w)), y: Math.max(0, c.y ?? 0), w, h: Math.max(1, c.h) };
  };

  const placed = cards
    .filter((c) => c.x !== undefined && c.y !== undefined && c.id !== first)
    .map((c) => ({ id: c.id, slot: fit(c) }))
    .sort((a, b) => a.slot.y - b.slot.y || a.slot.x - b.slot.x);
  const chosen = cards.find((c) => c.id === first && c.x !== undefined && c.y !== undefined);
  if (chosen) {
    const slot = fit(chosen);
    // Past the middle of a card means behind it. Without gravity nothing goes before the chosen one.
    const at = gravity ? placed.findIndex((p) => shareColumn(slot, p.slot) && slot.y <= p.slot.y + Math.floor((p.slot.h - 1) / 2)) : 0;
    placed.splice(at < 0 ? placed.length : at, 0, { id: chosen.id, slot });
  }

  for (const { id, slot } of placed) {
    const s = { ...slot };
    while (!isFree(s)) s.y++;
    if (gravity) while (s.y > 0 && isFree({ ...s, y: s.y - 1 })) s.y--;
    put(id, s);
  }
  for (const c of cards) {
    if (out.has(c.id)) continue;
    const s = fit({ ...c, x: 0, y: 0 });
    while (!isFree(s)) {
      if (s.x + s.w < columns) s.x++;
      else {
        s.x = 0;
        s.y++;
      }
    }
    put(c.id, s);
  }
  return out;
}

/** Order in which cards are read: from the top, then from the left. */
export const readingOrder = (a: { x?: number; y?: number }, b: { x?: number; y?: number }): number =>
  (a.y ?? Infinity) - (b.y ?? Infinity) || (a.x ?? Infinity) - (b.x ?? Infinity) || 0;
