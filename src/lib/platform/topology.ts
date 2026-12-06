import type { TopoLink } from './types.js';

export interface TreeInput {
  id: string;
  parent: string | null;
}

export interface TreeGroup {
  /** The parent the packed leaves hang off. */
  parent: string;
  /** Id used as the link target for the group frame: `grp:<parent>`. */
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  count: number;
}

export interface TreeLayout {
  pos: Record<string, { x: number; y: number; h: number }>;
  /** Links between nodes. A packed leaf's link is `ghost` (not drawn, still used for paths); its group frame gets the drawn link. */
  links: Pick<TopoLink, 'from' | 'to' | 'points' | 'ghost'>[];
  groups: TreeGroup[];
  width: number;
  height: number;
}

export interface TreeLayoutOptions {
  nodeW?: number;
  nodeH?: number;
  /** Height per node where it differs from `nodeH`, e.g. an expanded card. */
  heights?: Record<string, number>;
  colGap?: number;
  rowGap?: number;
  pad?: number;
  /**
   * Leaves that share a parent are packed into a framed grid of up to this many columns once
   * there are more than `packFrom` of them (guests of a host). That keeps the map wide rather
   * than tall, using the room next to short branches. 1 turns packing off.
   */
  packCols?: number;
  packFrom?: number;
  /** Space between packed columns. */
  packGap?: number;
}

/**
 * Left-to-right tree layout for Topology: depth becomes the column, every parent sits centred
 * on its children, and runs of leaves are packed into framed grids. Rows are measured in
 * pixels, so a node can be taller than the rest (expanded) and everything below moves down.
 * Links are orthogonal: from the parent's right edge to a shared bus, then to each child.
 */
export function layoutTree(nodes: TreeInput[], opts: TreeLayoutOptions = {}): TreeLayout {
  const {
    nodeW = 152,
    nodeH = 52,
    heights = {},
    colGap = 72,
    rowGap = 14,
    pad = 24,
    packCols = 3,
    packFrom = 3,
    packGap = 24
  } = opts;
  const kids = new Map<string | null, TreeInput[]>();
  for (const n of nodes) {
    const list = kids.get(n.parent) ?? [];
    list.push(n);
    kids.set(n.parent, list);
  }
  const ids = new Set(nodes.map((n) => n.id));
  const roots = nodes.filter((n) => n.parent === null || !ids.has(n.parent));
  const isLeaf = (n: TreeInput) => (kids.get(n.id) ?? []).length === 0;
  const hOf = (id: string) => heights[id] ?? nodeH;

  const pos: TreeLayout['pos'] = {};
  const links: TreeLayout['links'] = [];
  const groups: TreeGroup[] = [];
  const FRAME = 10; // frame padding around a packed grid
  const LABEL = 14; // room above a frame for its label
  let nextY = pad;
  let maxX = 0;

  /** Returns the y the node's links attach at (the middle of its header row). */
  function place(n: TreeInput, depth: number): number {
    const x = pad + depth * (nodeW + colGap);
    maxX = Math.max(maxX, x + nodeW);
    const h = hOf(n.id);
    const children = kids.get(n.id) ?? [];
    // Links attach to the header, so an expanded card keeps its connector where it was.
    const anchor = Math.min(h, nodeH) / 2;
    let top: number;

    if (children.length === 0) {
      top = nextY;
      nextY += h + rowGap;
    } else if (children.length > packFrom && packCols > 1 && children.every(isLeaf)) {
      const cols = Math.min(packCols, Math.ceil(children.length / packFrom));
      const rows = Math.ceil(children.length / cols);
      nextY += LABEL;
      const gridTop = nextY;
      const cx0 = x + nodeW + colGap;
      for (let r = 0; r < rows; r++) {
        const row = children.slice(r * cols, r * cols + cols);
        const rowH = Math.max(...row.map((c) => hOf(c.id)));
        for (const [k, c] of row.entries()) {
          pos[c.id] = { x: cx0 + k * (nodeW + packGap), y: nextY, h: hOf(c.id) };
          links.push({ from: n.id, to: c.id, points: [], ghost: true });
        }
        nextY += rowH + rowGap;
      }
      const gridBottom = nextY - rowGap;
      nextY += 6;
      const w = cols * nodeW + (cols - 1) * packGap + FRAME * 2;
      const gx = cx0 - FRAME;
      const gy = gridTop - FRAME;
      const gh = gridBottom - gridTop + FRAME * 2;
      const id = `grp:${n.id}`;
      groups.push({ parent: n.id, id, x: gx, y: gy, w, h: gh, count: children.length });
      maxX = Math.max(maxX, gx + w);
      const cy = (gridTop + gridBottom) / 2;
      top = cy - anchor;
      links.push({ from: n.id, to: id, points: [[x + nodeW, cy], [(x + nodeW + gx) / 2, cy], [(x + nodeW + gx) / 2, cy], [gx, cy]] });
    } else {
      const ys = children.map((c) => place(c, depth + 1));
      const cy = (ys[0]! + ys[ys.length - 1]!) / 2;
      top = cy - anchor;
      const midX = x + nodeW + colGap / 2;
      for (const [i, c] of children.entries()) {
        links.push({
          from: n.id,
          to: c.id,
          points: [
            [x + nodeW, cy],
            [midX, cy],
            [midX, ys[i]!],
            [midX + colGap / 2, ys[i]!]
          ]
        });
      }
    }
    // A tall card centred on its children could reach above the row cursor; that is fine,
    // rows below are placed after it, so only its own branch shares the space.
    pos[n.id] = { x, y: top, h };
    return top + anchor;
  }

  for (const r of roots) place(r, 0);

  let minY = Infinity;
  let maxY = 0;
  for (const p of Object.values(pos)) {
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y + p.h);
  }
  for (const g of groups) {
    minY = Math.min(minY, g.y - LABEL);
    maxY = Math.max(maxY, g.y + g.h);
  }
  // Shift everything down if a centred card rose above the top padding.
  const shift = minY < pad ? pad - minY : 0;
  if (shift) {
    for (const p of Object.values(pos)) p.y += shift;
    for (const g of groups) g.y += shift;
    for (const l of links) for (const pt of l.points) pt[1] += shift;
  }

  return {
    pos,
    links,
    groups,
    width: maxX + pad,
    height: maxY + shift + pad
  };
}
