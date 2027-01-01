import Phaser from 'phaser';

/**
 * Sand's parkour, as data: what a course is made of and how one is laid. No drawing and no physics.
 *
 * Every gap is bounded by the jump, not by taste. A hop covers about 140px at walking speed and climbs 82; the
 * generators stay well inside that, and anything wider always has a wall standing in the middle of it.
 */

export type SlabKind = 'stone' | 'sand' | 'slide' | 'spin' | 'flame';
/** What lies on a slab. */
export type Loot = 'none' | 'coins' | 'idol' | 'chest';

export interface Slab {
  /** Where its top face is drawn, which is also where a body stands on it. */
  x: number; y: number;
  /** Half a side. */
  r: number;
  z: number;
  kind: SlabKind;
  loot: Loot;
  gold: number;
  /** Temple Refuge: what is left of the bubble, and what it started with. */
  refuge: number; refugeMax: number;
  /** The one whole course leads here (Gauntlet only). */
  goal: boolean;
  /** Falling below it is not the end: a pillar of sand on the floor carries you back to the last of these. */
  check: boolean;
  /** The gap before it takes both of the Soul Scarf's dashes. */
  leap: boolean;
  seed: number;
  /** `slide`: the line it runs along, and its phase. */
  x0: number; y0: number; dx: number; dy: number; phase: number;
  /** `sand`: when someone first stood on it, and when it comes back after giving way. */
  stoodAt: number; goneUntil: number;
  bornAt: number;
}

export interface Wall {
  x: number; y: number;
  /** Half its length, along `ang`. */
  half: number;
  ang: number;
  /** Where hands go: whoever grabs on is pulled up to at least this. */
  grip: number;
  top: number;
  /** Which slab it leads to. */
  to: number;
  bornAt: number;
  seed: number;
}

export interface Course {
  id: number;
  gauntlet: boolean;
  slabs: Slab[];
  walls: Wall[];
  /** How many times it has been built on. */
  sections: number;
  until: number;
  /** The furthest slab reached, and the last checkpoint. */
  reached: number; check: number;
  /** Which way round the enemy it winds. */
  turn: 1 | -1;
  heading: number;
}

export interface Box { left: number; right: number; top: number; bottom: number }
interface Pt { x: number; y: number }

const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp = Phaser.Math.Clamp;

export const WALK_HOP = 118;
/** Half a wall's thickness. */
export const WALL_HALF_W = 7;
const SLAB_GAP_MIN = 92, SLAB_GAP_MAX = 116;
const WALL_GAP = 200;
/** Gauntlet only: edge to edge about 285px. One dash covers 250 or so, two about 340. */
const LEAP_GAP = 350;
/** How far a wall's grip stands over the slab it is jumped from, and the next slab over the grip. */
const GRIP_UP = 34, WALL_RISE = 56;
/** Columns are drawn downward from their top face, so a course keeps clear of the tray. */
const PAD = 46, PAD_BOTTOM = 70;

export function makeSlab(x: number, y: number, r: number, z: number, kind: SlabKind, bornAt: number): Slab {
  return {
    x, y, r, z, kind, loot: 'none', gold: 0, refuge: 0, refugeMax: 0, goal: false, check: false, leap: false, seed: Math.random() * 99,
    x0: x, y0: y, dx: 0, dy: 0, phase: Math.random() * 6.28, stoodAt: 0, goneUntil: 0, bornAt,
  };
}

function inside(p: Pt, b: Box): boolean { return p.x >= b.left + PAD && p.x <= b.right - PAD && p.y >= b.top + PAD && p.y <= b.bottom - PAD_BOTTOM; }
function keepIn(p: Pt, b: Box): Pt { return { x: clamp(p.x, b.left + PAD, b.right - PAD), y: clamp(p.y, b.top + PAD, b.bottom - PAD_BOTTOM) }; }

/** The next step of a course winding round `around`: on its ring, in the arena, and not on top of what is already there. */
function step(from: Pt, gap: number, c: Course, around: Pt, b: Box, ring: number): Pt {
  let best: Pt | null = null, bestScore = -Infinity;
  const out = Math.atan2(from.y - around.y, from.x - around.x), dist = Math.hypot(from.x - around.x, from.y - around.y);
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2, p = { x: from.x + Math.cos(ang) * gap, y: from.y + Math.sin(ang) * gap };
    if (!inside(p, b)) continue;
    const d = Math.hypot(p.x - around.x, p.y - around.y);
    const swing = Phaser.Math.Angle.Wrap(Math.atan2(p.y - around.y, p.x - around.x) - out) * c.turn;
    let near = Infinity;
    for (const s of c.slabs) if (s.x !== from.x || s.y !== from.y) near = Math.min(near, Math.hypot(s.x0 - p.x, s.y0 - p.y));
    // Round the enemy, near the ring, off the old slabs, and no hairpins.
    const score = swing * 60 - Math.abs(d - ring) * (dist > ring * 1.6 ? 0.5 : 0.8) - (near < 84 ? (84 - near) * 6 : 0)
      - Math.abs(Phaser.Math.Angle.Wrap(ang - c.heading)) * 14 + Math.random() * 10;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best ?? keepIn({ x: b.left + b.right - from.x, y: from.y }, b);
}

function wallBetween(a: Pt, z: number, to: Slab, toIdx: number, c: Course, b: Box, now: number): Wall {
  const ang = Math.atan2(to.y - a.y, to.x - a.x), mx = (a.x + to.x) / 2, my = (a.y + to.y) / 2;
  // Beside the line rather than across it, so the way on is open.
  const side = -c.turn * 24;
  const p = keepIn({ x: mx - Math.sin(ang) * side, y: my + Math.cos(ang) * side }, { left: b.left - 30, right: b.right + 30, top: b.top - 30, bottom: b.bottom });
  return { x: p.x, y: p.y, half: 40, ang, grip: z + GRIP_UP, top: z + GRIP_UP + 56, to: toIdx, bornAt: now, seed: Math.random() * 99 };
}

function dress(s: Slab, depth: number, always: boolean): void {
  if (!always && Math.random() > 0.68) return;
  const big = always || Math.random() < 0.25;
  s.loot = always ? 'chest' : big ? 'idol' : 'coins';
  s.gold = Math.round((always ? 6 : big ? 4 : 2) * (1 + depth * 0.55));
}

/** Four slabs, one wall jump, winding round `around`; grows out of the last slab when the course is already up. */
export function laySection(c: Course, from: Pt, around: Pt, b: Box, now: number, refuge: boolean): { slabs: Slab[]; walls: Wall[] } {
  const made: Slab[] = [], walls: Wall[] = [], depth = c.sections, n = depth === 0 ? 5 : 4;
  let at: Pt, z: number;
  const last = c.slabs[c.slabs.length - 1];
  if (last) { at = { x: last.x0, y: last.y0 }; z = last.z; } else {
    at = from; z = 0;
    c.heading = Math.atan2(around.y - from.y, around.x - from.x) + c.turn * 1.2;
  }
  const wallAt = depth === 0 ? 2 : Phaser.Math.Between(1, 2);
  for (let i = 0; i < n; i++) {
    const first = !last && i === 0, wall = i === wallAt;
    const gap = first ? 74 : wall ? WALL_GAP : rnd(SLAB_GAP_MIN, SLAB_GAP_MAX);
    const p = step(at, gap, c, around, b, 185 + depth * 12);
    const up = first ? 46 : wall ? GRIP_UP + WALL_RISE : rnd(20, 36);
    const roll = Math.random();
    const kind: SlabKind = first || i === n - 1 || depth === 0 ? 'stone' : roll < 0.22 + depth * 0.05 ? 'sand' : roll < 0.45 + depth * 0.06 && !wall ? 'slide' : 'stone';
    const s = makeSlab(p.x, p.y, first ? 34 : Math.max(24, 30 - depth * 1.5), z + up, kind, now + i * 70);
    if (kind === 'slide') { const a = Math.atan2(p.y - at.y, p.x - at.x) + Math.PI / 2; s.dx = Math.cos(a) * 22; s.dy = Math.sin(a) * 22; }
    if (wall) walls.push(wallBetween(at, z, s, c.slabs.length, c, b, now + i * 70));
    if (!first) dress(s, depth, i === n - 1);
    if (i === n - 1) s.check = true;
    if (refuge && (i === n - 1 || Math.random() < 0.2)) s.refuge = s.refugeMax = 35 + depth * 10;
    c.heading = Math.atan2(p.y - at.y, p.x - at.x);
    made.push(s); at = p; z = s.z;
    c.slabs.push(s);
  }
  c.walls.push(...walls);
  c.sections++;
  return { slabs: made, walls };
}

/**
 * The Gauntlet: once round the arena against its walls, climbing all the way, and a last run into the middle.
 * Its slabs are evenly spaced along that line, so it is always the same length in hops whatever the arena.
 */
export function layGauntlet(c: Course, from: Pt, b: Box, now: number, refuge: boolean): { slabs: Slab[]; walls: Wall[] } {
  const L = b.left + 62, R = b.right - 62, T = b.top + 66, B = b.bottom - 84;
  const corners: Pt[] = [{ x: L, y: B }, { x: L, y: T }, { x: R, y: T }, { x: R, y: B }];
  let start = 0;
  for (let i = 1; i < 4; i++) if (Math.hypot(corners[i].x - from.x, corners[i].y - from.y) < Math.hypot(corners[start].x - from.x, corners[start].y - from.y)) start = i;
  const path: Pt[] = [];
  for (let i = 0; i < 4; i++) path.push(corners[(start + i * c.turn + 8) % 4]);
  // Home along the side it started from, then in to the shrine.
  const s0 = path[0], s3 = path[3], mid = { x: (L + R) / 2, y: (T + B) / 2 };
  path.push({ x: s3.x + (s0.x - s3.x) * 0.5, y: s3.y + (s0.y - s3.y) * 0.5 }, mid);
  const lens: number[] = []; let total = 0;
  for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y); lens.push(d); total += d; }
  const pointAt = (d: number): Pt => {
    for (let i = 0; i < lens.length; i++) { if (d <= lens[i] || i === lens.length - 1) { const k = Math.min(1, d / lens[i]); return { x: path[i].x + (path[i + 1].x - path[i].x) * k, y: path[i].y + (path[i + 1].y - path[i].y) * k }; } d -= lens[i]; }
    return path[path.length - 1];
  };
  // Hops, a leap that wants both dashes, a wall jump, and round again. A leap or a wall waits until it has a straight run.
  type Step = { gap: number; what: 'hop' | 'leap' | 'wall' };
  const CYCLE: Step['what'][] = ['hop', 'hop', 'leap', 'hop', 'wall', 'hop'], GAP = { hop: 108, leap: LEAP_GAP, wall: WALL_GAP };
  const lay = (k: number): { steps: Step[]; off: number } => {
    const steps: Step[] = []; let at = 0, turn = 0;
    while (at < total - 50) {
      let what = CYCLE[turn % CYCLE.length], gap = GAP[what] * (what === 'leap' ? 1 : k);
      const a = pointAt(at), q = pointAt(at + gap);
      if (what !== 'hop' && (at + gap > total - 90 || Math.hypot(q.x - a.x, q.y - a.y) < gap * 0.97)) { what = 'hop'; gap = GAP.hop * k; } else turn++;
      steps.push({ gap, what }); at += gap;
    }
    return { steps, off: Math.abs(at - total) };
  };
  let plan = lay(1);
  for (let k = 0.9; k <= 1.1; k += 0.01) { const q = lay(k); if (q.off < plan.off) plan = q; }
  const steps = plan.steps, slabs: Slab[] = [], walls: Wall[] = [];
  let d = 0, z = 46, at = path[0];
  const KINDS: SlabKind[] = ['sand', 'spin', 'flame', 'slide', 'spin', 'sand', 'flame'];
  let tricky = 0;
  for (let i = 0; i <= steps.length; i++) {
    const wall = steps[i - 1]?.what === 'wall', leap = steps[i - 1]?.what === 'leap', goal = i === steps.length, check = !goal && (i === 0 || leap || steps[i].what === 'leap');
    if (i > 0) { d += steps[i - 1].gap; z += wall ? GRIP_UP + WALL_RISE - 20 : leap ? 4 : 16; }
    const p = goal ? mid : pointAt(d), kind: SlabKind = check || goal || wall || leap ? 'stone' : KINDS[tricky++ % KINDS.length];
    const s = makeSlab(p.x, p.y, goal ? 40 : kind === 'spin' ? 36 : check || leap ? 34 : 28, z, kind, now + i * 55);
    if (kind === 'slide') { const a = Math.atan2(p.y - at.y, p.x - at.x) + Math.PI / 2; s.dx = Math.cos(a) * 20; s.dy = Math.sin(a) * 20; }
    s.check = check; s.goal = goal; s.leap = leap;
    if (!goal && !check && i % 2) { s.loot = i % 2 ? 'coins' : 'idol'; s.gold = 4; }
    if (refuge && check && i > 0) s.refuge = s.refugeMax = 60;
    if (wall) { c.heading = 0; walls.push(wallBetween(at, slabs[i - 1].z, s, i, c, b, now + i * 55)); }
    slabs.push(s); at = p;
  }
  c.slabs.push(...slabs); c.walls.push(...walls); c.sections = 1;
  return { slabs, walls };
}

// ── Over the wire ─────────────────────────────────────────────────────────────

const KIND_IDS: SlabKind[] = ['stone', 'sand', 'slide', 'spin', 'flame'];
const LOOT_IDS: Loot[] = ['none', 'coins', 'idol', 'chest'];

/** A section as text. The reader draws it mirrored; nobody on that side ever stands on it. */
export function packSection(slabs: Slab[], walls: Wall[]): string {
  const n = (v: number): string => String(Math.round(v));
  const a = slabs.map((s) => [n(s.x0), n(s.y0), n(s.r), n(s.z), KIND_IDS.indexOf(s.kind), LOOT_IDS.indexOf(s.loot), n(s.refuge), s.goal ? 1 : s.leap ? 2 : 0, n(s.dx), n(s.dy)].join(',')).join(';');
  const w = walls.map((q) => [n(q.x), n(q.y), n(q.half), q.ang.toFixed(2), n(q.grip), n(q.top)].join(',')).join(';');
  return `${a}|${w}`;
}

export function unpackSection(text: string, width: number, now: number): { slabs: Slab[]; walls: Wall[] } {
  const [a = '', w = ''] = text.split('|'), rows = (t: string): number[][] => t.split(';').filter(Boolean).map((r) => r.split(',').map(Number)).filter((r) => r.every(Number.isFinite));
  return {
    slabs: rows(a).filter((r) => r.length >= 10).map((r, i) => {
      const s = makeSlab(width - r[0], r[1], clamp(r[2], 10, 60), clamp(r[3], 0, 900), KIND_IDS[r[4]] ?? 'stone', now + i * 55);
      s.loot = LOOT_IDS[r[5]] ?? 'none'; s.refuge = s.refugeMax = r[6]; s.goal = r[7] === 1; s.leap = r[7] === 2; s.dx = -r[8]; s.dy = r[9];
      return s;
    }),
    walls: rows(w).filter((r) => r.length >= 6).map((r) => ({ x: width - r[0], y: r[1], half: r[2], ang: Math.PI - r[3], grip: r[4], top: r[5], to: 0, bornAt: now, seed: 1 })),
  };
}
