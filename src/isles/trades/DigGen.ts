import type { DigSite, Twist } from './DigSites';

/** One floor of a mine: solid rock with a few hollows in it, and the ladder under one of the rocks. */

export const COLS = 26, ROWS = 18, CELL = 48;
export type CellKind = 'floor' | 'wall' | 'rock' | 'hard' | 'ore' | 'seam';
export interface Cell { k: CellKind; hp: number; max: number; ore?: string; hides?: 'ladder' | 'keg' | 'gas' | 'crawler' }
export interface Floor {
  cells: Cell[]; start: [number, number]; ladder: [number, number]; found: boolean;
  chests: { x: number; y: number; open: number }[];
  crawlers: { x: number; y: number; moth: boolean }[];
  vents: { x: number; y: number; off: number }[];
  twists: Twist[];
}
export const at = (cx: number, cy: number): number => cy * COLS + cx;
export const mid = (c: number): number => c * CELL + CELL / 2;
const solid = (k: CellKind, hp: number, more: Partial<Cell> = {}): Cell => ({ k, hp, max: hp, ...more });

export function genFloor(site: DigSite, floor: number, rng: () => number): Floor {
  for (let i = 0; ; i++) { const f = tryFloor(site, floor, rng); if ((reachable(f) && f.cells.filter((c) => c.ore).length >= 14) || i > 60) return f; }
}

/** The ladder can be dug to without having to get through anything hard. */
function reachable(f: Floor): boolean {
  const seen = new Set([at(...f.start)]), todo = [f.start];
  while (todo.length) {
    const [x, y] = todo.pop()!;
    if (x === f.ladder[0] && y === f.ladder[1]) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = at(x + dx, y + dy), c = f.cells[n];
      if (!c || c.k === 'wall' || c.k === 'hard' || seen.has(n)) continue;
      seen.add(n); todo.push([x + dx, y + dy]);
    }
  }
  return false;
}

function tryFloor(site: DigSite, floor: number, rng: () => number): Floor {
  const int = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1)), twists = site.twists[floor - 1] ?? [], rockHp = 3 + Math.floor(floor / 3);
  const cells: Cell[] = Array.from({ length: COLS * ROWS }, (_, i) => { const x = i % COLS, y = Math.floor(i / COLS); return x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 ? solid('wall', 1) : solid('rock', rockHp); });
  const inside = (x: number, y: number): boolean => x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1;
  const start: [number, number] = [rng() < 0.5 ? int(3, 6) : int(COLS - 7, COLS - 4), int(4, ROWS - 5)];
  const far = (x: number, y: number): number => Math.abs(x - start[0]) + Math.abs(y - start[1]);
  const open = (x: number, y: number): void => { if (inside(x, y)) cells[at(x, y)] = solid('floor', 0); };

  // Hard rock first, so that everything after it can cut into it.
  for (let n = 4 + Math.floor(floor / 2); n > 0; n--) {
    let x = int(2, COLS - 3), y = int(2, ROWS - 3);
    for (let s = int(5, 11); s > 0; s--) { if (inside(x, y) && far(x, y) > 3) cells[at(x, y)] = solid('hard', 9 + floor); x += int(-1, 1); y += int(-1, 1); }
  }
  // Hollows, some of them joined to nothing.
  const hollows: [number, number][] = [];
  for (let n = 0; n < 6; n++) {
    const x = int(3, COLS - 4), y = int(3, ROWS - 4);
    if (far(x, y) < 6 || hollows.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 5)) continue;
    hollows.push([x, y]);
    for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) if (Math.abs(dx) + Math.abs(dy) < 3 && rng() < 0.9) open(x + dx, y + dy);
  }
  // The old workings by the lift.
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) open(start[0] + dx, start[1] + dy);
  let [wx, wy] = start;
  for (let s = 0; s < 16; s++) { if (rng() < 0.5) wx = Math.max(2, Math.min(COLS - 3, wx + int(-1, 1))); else wy = Math.max(2, Math.min(ROWS - 3, wy + int(-1, 1))); open(wx, wy); }

  // The ladder, with nothing worse than plain rock round it.
  let ladder: [number, number] = [COLS - 1 - start[0], ROWS - 1 - start[1]];
  for (let i = 0; i < 60; i++) { const x = int(2, COLS - 3), y = int(2, ROWS - 3); if (far(x, y) >= 12 && cells[at(x, y)].k !== 'floor') { ladder = [x, y]; break; } }
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (inside(ladder[0] + dx, ladder[1] + dy) && cells[at(ladder[0] + dx, ladder[1] + dy)].k === 'hard') cells[at(ladder[0] + dx, ladder[1] + dy)] = solid('rock', rockHp);
  cells[at(...ladder)] = solid('rock', rockHp, { hides: 'ladder' });

  const plain = (x: number, y: number): boolean => inside(x, y) && cells[at(x, y)].k === 'rock' && !cells[at(x, y)].hides;
  const table = site.ore[Math.min(site.ore.length, floor) - 1], total = table.reduce((n, [, w]) => n + w, 0);
  const pick = (): string => { let r = rng() * total; for (const [id, w] of table) { r -= w; if (r <= 0) return id; } return table[0][0]; };
  for (let n = (twists.includes('lode') ? 17 : 10) + Math.floor(floor / 2); n > 0; n--) {
    let x = int(1, COLS - 2), y = int(1, ROWS - 2); const ore = pick();
    for (let s = int(1, 4); s > 0; s--) { if (plain(x, y)) cells[at(x, y)] = solid('ore', rockHp + 2, { ore }); if (rng() < 0.5) x += rng() < 0.5 ? 1 : -1; else y += rng() < 0.5 ? 1 : -1; }
  }
  if (site.tool === 'powder') {
    for (let n = 4; n > 0; n--) { let x = int(2, COLS - 3), y = int(2, ROWS - 3); const flat = rng() < 0.6; for (let s = int(3, 6); s > 0; s--) { if (plain(x, y)) cells[at(x, y)] = solid('seam', 2); if (flat) x++; else y++; if (rng() < 0.25) { if (flat) y++; else x++; } } }
  }
  const hide = (what: Cell['hides'], n: number): void => { for (let i = 0; n > 0 && i < 300; i++) { const x = int(1, COLS - 2), y = int(1, ROWS - 2); if (plain(x, y) && far(x, y) > 3) { cells[at(x, y)].hides = what; n--; } } };
  if (site.tool === 'powder') hide('keg', 4);
  if (twists.includes('gas')) hide('gas', 14);
  hide('crawler', 2 + Math.floor(floor / 2));

  const holes: [number, number][] = [];
  cells.forEach((c, i) => { const x = i % COLS, y = Math.floor(i / COLS); if (c.k === 'floor' && far(x, y) > 4) holes.push([x, y]); });
  const take = (): [number, number] | null => (holes.length ? holes.splice(Math.floor(rng() * holes.length), 1)[0] : null);
  const chests: Floor['chests'] = [], crawlers: Floor['crawlers'] = [], vents: Floor['vents'] = [];
  for (let n = floor > 2 ? 2 : 1; n > 0; n--) { const h = take(); if (h) chests.push({ x: mid(h[0]), y: mid(h[1]), open: 0 }); }
  for (let n = 1 + Math.ceil(floor / 2) + (twists.includes('nest') ? 4 : 0); n > 0; n--) { const h = take(); if (h) crawlers.push({ x: mid(h[0]), y: mid(h[1]), moth: floor > 2 && rng() < 0.35 }); }
  if (twists.includes('jets')) for (let n = 7; n > 0; n--) { const h = take(); if (h) vents.push({ x: mid(h[0]), y: mid(h[1]), off: rng() * 4 }); }
  return { cells, start, ladder, found: false, chests, crawlers, vents, twists };
}
