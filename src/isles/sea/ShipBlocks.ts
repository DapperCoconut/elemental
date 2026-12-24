/**
 * The player's own ship, built a block at a time at the shipwright's (`ShipyardScene`). Pure data and pure functions:
 * what a block or a fitting costs and does, how big a slipway is, the blueprints, and what a finished ship is like to
 * sail. `ShipDeck` turns a layout into a floor; `IslesSave` remembers it.
 *
 * A layout is a record of `"c,r"` → cell. Columns run either side of 0, rows run aft from the bow at 0, so a bigger
 * slipway only ever adds room and never moves what is already built.
 */

export type Mat = 'wood' | 'scrap' | 'refined';
export type FitKind = 'mast' | 'engine' | 'net' | 'cannon';
export interface ShipCell { b: Mat; f?: FitKind }
export type ShipCells = Record<string, ShipCell>;

export interface Boat {
  /** How big the slipway is: an index into `TIERS`. */
  tier: number;
  cells: ShipCells;
  /** The ship as it was when it last put to sea: what the shipwright patches a wreck back to. */
  plan: ShipCells | null;
  /** Blocks and fittings bought but not built with. */
  stock: Record<string, number>;
  upgrades: Record<string, number>;
  ubers: string[];
  uber: string | null;
}

export const MATS: Record<Mat, { name: string; price: number; strength: number; weight: number; text: string; color: number; lit: number; dark: number }> = {
  wood: { name: 'Wood', price: 10, strength: 1, weight: 1, text: 'Cheap and light, and the first thing to break.', color: 0x8a6238, lit: 0xb08a58, dark: 0x4a3018 },
  scrap: { name: 'Scrap Metal', price: 26, strength: 1.9, weight: 1.35, text: 'Bent plate and old doors. Nearly twice as strong as wood, and heavier.', color: 0x7a6a62, lit: 0xa08a7c, dark: 0x3c322e },
  refined: { name: 'Refined Metal', price: 60, strength: 3.4, weight: 1.55, text: 'Clean rolled steel. The strongest there is.', color: 0x7e97ac, lit: 0xc8dcec, dark: 0x33465a },
};
export const MAT_IDS = Object.keys(MATS) as Mat[];

export const FITS: Record<FitKind, { name: string; price: number; weight: number; text: string }> = {
  mast: { name: 'Mast', price: 0, weight: 0.5, text: 'No ship moves without one. More masts pull harder, each a little less than the last.' },
  engine: { name: 'Engine', price: 360, weight: 3, text: 'Drives the ship along whatever the wind does.' },
  net: { name: 'Fishing Net', price: 180, weight: 0.5, text: 'Drags behind the ship and fills with fish by itself, and pulls in anything adrift.' },
  cannon: { name: 'Cannon', price: 230, weight: 2, text: 'Fires by itself at whatever is in the ship\'s way.' },
};
export const FIT_IDS = Object.keys(FITS) as FitKind[];

/** Slipways: how large a ship may be. */
export const TIERS: { name: string; w: number; h: number; price: number }[] = [
  { name: 'Beach', w: 5, h: 7, price: 0 },
  { name: 'Slipway', w: 7, h: 9, price: 900 },
  { name: 'Dry Dock', w: 9, h: 12, price: 2800 },
  { name: 'Great Yard', w: 13, h: 15, price: 7000 },
];

export const MIN_BLOCKS = 6;
export const keyOf = (c: number, r: number): string => `${c},${r}`;
export const at = (key: string): [number, number] => key.split(',').map(Number) as [number, number];
export const inYard = (tier: number, c: number, r: number): boolean => {
  const t = TIERS[tier];
  return Math.abs(c) <= (t.w - 1) / 2 && r >= 0 && r < t.h;
};
export const copyCells = (c: ShipCells): ShipCells => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, { ...v }]));
export const countFit = (c: ShipCells, f: FitKind): number => Object.values(c).filter((x) => x.f === f).length;
export const priceOf = (part: string): number => MATS[part as Mat]?.price ?? FITS[part as FitKind]?.price ?? 0;
export const worthOf = (c: ShipCells): number => Object.values(c).reduce((n, x) => n + MATS[x.b].price + (x.f ? FITS[x.f].price : 0), 0);

export function freshBoat(): Boat {
  return { tier: 0, cells: {}, plan: null, stock: {}, upgrades: {}, ubers: [], uber: null };
}

// ── Blueprints ─────────────────────────────────────────────────────────

export interface Blueprint { id: string; name: string; tier: number; text: string; rows: string[]; fits: string[] }
/** `rows`: w / s / r for the block. `fits`: M / E / N / C on top of it. Both centred on column 0. */
export const BLUEPRINTS: Blueprint[] = [
  {
    id: 'raft', name: 'Driftwood Raft', tier: 0, text: 'Twelve planks and a mast. It floats.',
    rows: ['www', 'www', 'www', 'www'],
    fits: ['...', '.M.', '...', '...'],
  },
  {
    id: 'sloop', name: 'Cinder Sloop', tier: 1, text: 'A wooden deck in a scrap hull, with a gun on the bow and a net aft.',
    rows: ['..s..', '.sss.', 'swwws', 'swwws', 'swwws', 'swwws', 'swwws', '.sss.'],
    fits: ['.....', '..C..', '.....', '..M..', '.....', '.....', '.....', '..N..'],
  },
  {
    id: 'brig', name: 'Brandbreaker Brigantine', tier: 2, text: 'Two masts, two guns, an engine, and scrap from stem to stern.',
    rows: ['...s...', '..sss..', '.sssss.', 'ssssss' + 's', 'swwwwws', 'swwwwws', 'swwwwws', 'swwwwws', 'swwwwws', 'sssssss', '.sssss.'],
    fits: ['.......', '.......', '.C...C.', '.......', '...M...', '.......', '.......', '...M...', '.......', '.......', '.N.E.N.'],
  },
  {
    id: 'dreadnought', name: 'Dreadnought of Oblivion', tier: 3, text: 'Refined metal, three masts, two engines and four guns. Built to be stood on by something that is being bitten.',
    rows: ['.....r.....', '....rrr....', '...rrrrr...', '..rrrrrrr..', '.rrsssssrr.', 'rrsssssssrr', 'rrsssssssrr', 'rrsssssssrr', 'rrsssssssrr', 'rrsssssssrr', 'rrsssssssrr', 'rrsssssssrr', '.rrrrrrrrr.', '..rrrrrrr..'],
    fits: ['...........', '...........', '...C...C...', '...........', '.....M.....', '...........', 'C.........C', '...........', '.....M.....', '...........', '...........', '.....M.....', '...........', '..N.E.E.N..'],
  },
];
const LETTER: Record<string, Mat> = { w: 'wood', s: 'scrap', r: 'refined' };
const FIT_LETTER: Record<string, FitKind> = { M: 'mast', E: 'engine', N: 'net', C: 'cannon' };
export function blueprintCells(b: Blueprint): ShipCells {
  const out: ShipCells = {};
  b.rows.forEach((row, r) => [...row].forEach((ch, i) => {
    if (!LETTER[ch]) return;
    const f = FIT_LETTER[b.fits[r]?.[i] ?? ''];
    out[keyOf(i - (row.length - 1) / 2, r)] = { b: LETTER[ch], ...(f ? { f } : {}) };
  }));
  return out;
}
/** A tenth off for taking it whole. */
export const blueprintPrice = (b: Blueprint): number => Math.round(worthOf(blueprintCells(b)) * 0.09) * 10;

// ── What a ship is like ────────────────────────────────────────────────

export interface ShipStats {
  blocks: number;
  hull: number;
  /** Pixels a second over open water; metres on a voyage run off it too. */
  speed: number;
  /** Turn rate. */
  handling: number;
  /** Multiplier on what is hauled aboard. */
  hold: number;
  masts: number; engines: number; nets: number; cannons: number;
}

export function shipStats(cells: ShipCells, upgrades: Record<string, number> = {}): ShipStats {
  const all = Object.values(cells), blocks = all.length;
  const strength = all.reduce((n, x) => n + MATS[x.b].strength, 0);
  const mass = Math.max(1, all.reduce((n, x) => n + MATS[x.b].weight + (x.f ? FITS[x.f].weight : 0), 0));
  const masts = countFit(cells, 'mast'), engines = countFit(cells, 'engine'), nets = countFit(cells, 'net'), cannons = countFit(cells, 'cannon');
  let drive = engines * 1.2;
  for (let i = 0; i < masts; i++) drive += Math.pow(0.65, i);
  return {
    blocks, masts, engines, nets, cannons,
    hull: blocks ? Math.max(1, Math.round(0.53 * Math.pow(strength, 0.7))) : 0,
    speed: masts ? Math.round(Math.min(280, 65 + 290 * drive / Math.sqrt(mass)) * (1 + (upgrades.sails ?? 0) * 0.12)) : 0,
    handling: Math.max(1.5, 3.3 - Math.sqrt(mass) * 0.1) * (1 + (upgrades.rudder ?? 0) * 0.12),
    hold: Math.round((1 + blocks * 0.009) * 100) / 100,
  };
}

/** Every reason this ship cannot put to sea. Empty: she is ready. */
export function shipFaults(cells: ShipCells): string[] {
  const keys = Object.keys(cells), out: string[] = [];
  if (keys.length < MIN_BLOCKS) out.push(`She needs at least ${MIN_BLOCKS} blocks to stand on.`);
  if (keys.length) {
    const seen = new Set([keys[0]]), edge = [keys[0]];
    while (edge.length) {
      const [c, r] = at(edge.pop()!);
      for (const k of [keyOf(c + 1, r), keyOf(c - 1, r), keyOf(c, r + 1), keyOf(c, r - 1)]) if (cells[k] && !seen.has(k)) { seen.add(k); edge.push(k); }
    }
    if (seen.size < keys.length) out.push('She is in more than one piece. Join the blocks up.');
  }
  if (!countFit(cells, 'mast')) out.push('She has no mast. They are free.');
  return out;
}

// ── Building ───────────────────────────────────────────────────────────

export function stockUp(b: Boat, part: string, n = 1): void { b.stock[part] = (b.stock[part] ?? 0) + n; }

/** Take a whole layout apart into the stock. */
export function dismantle(b: Boat): void {
  for (const x of Object.values(b.cells)) { stockUp(b, x.b); if (x.f) stockUp(b, x.f); }
  b.cells = {};
}

/** She went down: about a third of the blocks are lost for good. Whatever was bolted to them is salvaged. */
export function wreck(b: Boat, rng: () => number = Math.random): number {
  const keys = Object.keys(b.cells);
  b.plan = copyCells(b.cells);
  const n = Math.max(1, Math.round(keys.length * 0.35));
  for (let i = 0; i < n; i++) {
    const left = Object.keys(b.cells), k = left[Math.floor(rng() * left.length)], x = b.cells[k];
    if (x.f) stockUp(b, x.f);
    delete b.cells[k];
  }
  return n;
}

/** What it takes to put her back as she was: the parts still missing, and what they cost past what is in stock. */
export function patchCost(b: Boat): { parts: number; coins: number } {
  const left = { ...b.stock };
  let parts = 0, coins = 0;
  const need = (part: string) => { parts++; if ((left[part] ?? 0) > 0) left[part]--; else coins += priceOf(part); };
  for (const [k, x] of Object.entries(b.plan ?? {})) {
    const have = b.cells[k];
    if (!have) { need(x.b); if (x.f) need(x.f); }
  }
  return { parts, coins };
}
/** Do it. The coins have been paid. */
export function patch(b: Boat): void {
  const take = (part: string) => { if ((b.stock[part] ?? 0) > 0) b.stock[part]--; };
  for (const [k, x] of Object.entries(b.plan ?? {})) if (!b.cells[k]) { take(x.b); if (x.f) take(x.f); b.cells[k] = { ...x }; }
}

/** What a save from before the shipyard held: a boat by name, and three upgrades that are blocks and fittings now. */
export function fromOldBoat(old: { owned?: string | null; upgrades?: Record<string, number> }): { boat: Partial<Boat>; coins: number } {
  const paid: Record<string, number[]> = { hull: [140, 320, 640], cannon: [160, 360, 720], net: [90, 210] };
  const upgrades = { ...(old.upgrades ?? {}) };
  let coins = 0;
  for (const [id, prices] of Object.entries(paid)) { for (let i = 0; i < (upgrades[id] ?? 0); i++) coins += prices[i] ?? 0; delete upgrades[id]; }
  const print = BLUEPRINTS.find((b) => b.id === old.owned);
  return { boat: { upgrades, ...(print ? { tier: print.tier, cells: blueprintCells(print) } : {}) }, coins };
}
