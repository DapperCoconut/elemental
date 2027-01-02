import { can } from '../Ladders';
import { getMat } from '../Materials';
import { elite, } from '../Lists';
import { DEEP_FROM, floorOres, type FoeKind, floorTier, isGuardFloor, type MineDef } from './Mines';

/** Lays one floor out: what stands where. Pure but for `can`, so `.check-skills.mjs` can lay thousands. */

export const W = 1200, H = 800;
/** Where things may stand: clear of the walls, the health bar above and the ability tray below. */
export const BOX = { l: 78, r: W - 78, t: 124, b: H - 118 };
export const LIFT = { x: 600, y: 654 };

export type NodeKind = 'rock' | 'ore' | 'heart' | 'fossil' | 'geode' | 'shadow' | 'barrel' | 'door' | 'sleeper' | 'star' | 'gate' | 'chest' | 'post';
export interface VeinAt { id: number; i: number; of: number; /** On the longer side of a fork, which ends without a Heart. */ side?: true; living?: true }
export interface NodeSpec {
  kind: NodeKind; x: number; y: number; r: number; mat?: string; n: number; hp: number; tier: number; seed: number;
  vein?: VeinAt; drift?: true; /** The way down is under it. */ hatch?: true; /** In the wall, until something rings. */ hidden?: true; high?: true;
}
export interface FoeSpec { kind: FoeKind | 'eater' | 'sleeper'; x: number; y: number; shadow?: true; nose?: true }
export interface FloorPlan {
  floor: number; tier: number; dark: boolean; guard: boolean; nodes: NodeSpec[]; foes: FoeSpec[];
  /** Oil on the floor, as runs of points; belts, as strips; props and lamp posts that hold something off. */
  oil: { x: number; y: number }[][]; belts: { x: number; y: number; w: number; dir: 1 | -1 }[]; props: { x: number; y: number }[];
  veins: number;
}
export type Rng = () => number;

/** What one thing takes to break, by tier, before the pickaxe. */
export const ORE_HP = [0, 75, 125, 185, 260, 360];
const ODDS: Record<NodeKind, number> = { rock: 0.62, ore: 1, heart: 1.9, fossil: 1.7, geode: 2.2, shadow: 1.5, barrel: 0.08, door: 2.6, sleeper: 1.2, star: 1.2, gate: 1, chest: 0.5, post: 0.3 };
export const nodeHp = (k: NodeKind, tier: number, floor: number): number => Math.round(ORE_HP[tier] * ODDS[k] * (1 + Math.min(12, floor) * 0.025));

export function pickOre(ores: readonly [string, number][], rng: Rng): string {
  let n = rng() * ores.reduce((s, [, w]) => s + w, 0);
  for (const [id, w] of ores) if ((n -= w) <= 0) return id;
  return ores[0][0];
}
/** A chance, made better by luck and the slime checklist's perk. */
export interface Odds { luck: number; rested: boolean; /** The vein followed down from above. */ falling: number; mother: boolean; deepRun: number }

export function layFloor(m: MineDef, floor: number, rng: Rng, o: Odds): FloorPlan {
  const tier = floorTier(m, floor), ores = floorOres(m, floor), guard = isGuardFloor(floor), dark = floor >= m.dark, nodes: NodeSpec[] = [], foes: FoeSpec[] = [], hunger = elite('slime') ? 1.25 : 1;
  const chance = (p: number): boolean => rng() < p;
  // Places: a jittered grid, clear of the lift.
  const cols = 10, rows = 5, cw = (BOX.r - BOX.l) / (cols - 1), ch = (BOX.b - BOX.t) / (rows - 1), cells: { x: number; y: number; c: number; r: number; used: boolean }[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = BOX.l + c * cw + (rng() - 0.5) * cw * 0.34, y = BOX.t + r * ch + (rng() - 0.5) * ch * 0.34;
    cells.push({ x, y, c, r, used: Math.hypot(x - LIFT.x, (y - LIFT.y) * 1.1) < 128 || (guard && Math.hypot(x - 600, y - 330) < 190) });
  }
  const free = (): (typeof cells)[number] | undefined => { const l = cells.filter((c) => !c.used); return l[Math.floor(rng() * l.length)]; };
  const put = (kind: NodeKind, mat: string | undefined, at: { x: number; y: number; used?: boolean } | undefined, extra: Partial<NodeSpec> = {}): NodeSpec | null => {
    if (!at) return null;
    at.used = true;
    const t = mat ? Math.max(1, Math.min(tier, getMat(mat)?.tier ?? tier)) : tier, size = kind === 'heart' || kind === 'geode' || kind === 'door' ? 36 : kind === 'rock' ? 27 + rng() * 7 : kind === 'barrel' || kind === 'post' ? 20 : 30 + rng() * 4;
    const n: NodeSpec = { kind, mat, x: at.x, y: at.y, r: size, n: kind === 'ore' ? 1 + Math.floor(rng() * 2) : 1, hp: nodeHp(kind, t, floor), tier: t, seed: Math.floor(rng() * 9999), ...extra };
    nodes.push(n);
    return n;
  };

  // Veins first: a run of neighbouring cells, its Heart at the end.
  let veins = 0;
  const vein = (len: number, mats: { shadow: boolean; living: boolean; side: boolean }, mat = ores[rng() < 0.75 ? 0 : 1][0]): NodeSpec[] => {
    const start = free(), run: (typeof cells)[number][] = [], id = ++veins;
    if (!start) return [];
    let at = start; at.used = true; run.push(at);
    while (run.length < len + 1) {
      const next = cells.filter((c) => !c.used && Math.abs(c.c - at.c) <= 1 && Math.abs(c.r - at.r) <= 1).sort(() => rng() - 0.5)[0];
      if (!next) break;
      next.used = true; run.push(next); at = next;
    }
    if (run.length < 3) { for (const c of run) c.used = false; veins--; return []; }
    const last = run.length - 1, out: NodeSpec[] = [];
    run.forEach((c, i) => {
      const shade = mats.shadow && i >= Math.ceil(last * 0.5) && i < last, v: VeinAt = { id, i, of: last, ...(mats.living ? { living: true as const } : {}) };
      const n = put(i === last ? 'heart' : shade ? 'shadow' : 'ore', i === last ? undefined : shade ? 'shadowore' : mat, c, { vein: v, seed: id * 131 });
      if (n) out.push(n);
    });
    // A fork: three more pieces off to one side, and no Heart.
    if (mats.side) { const from = run[Math.floor(last / 2)]; let k = 0; for (const c of cells.filter((q) => !q.used && Math.abs(q.c - from.c) <= 1 && Math.abs(q.r - from.r) <= 1).slice(0, 3)) put('ore', mat, c, { vein: { id, i: Math.floor(last / 2) + ++k, of: last, side: true }, n: 2, seed: id * 131 }); }
    return out;
  };
  const home = m.home === 'veins', long = (o.falling > 0 ? 1 : 0) + (elite('sound') ? 1 : 0) + (home ? 1 : 0);
  if (can('vein') && !guard) {
    const many = (o.falling > 0 || home || chance(0.62 + o.luck) ? 1 : 0) + (home || chance(0.16 + o.luck) ? 1 : 0);
    for (let i = 0; i < many; i++) vein(3 + Math.floor(rng() * 2) + long, { shadow: can('vein-shadow') && floor >= 3 && chance(0.28), living: can('vein-living') && chance(0.25), side: can('vein-fork') && chance(0.45) });
    if (o.mother) vein(9, { shadow: false, living: false, side: false }, ores[0][0]).forEach((n) => { if (n.kind === 'heart') n.mat = 'motherheart'; });
    // Two that touch: where they meet is Crossed Ore.
    if (can('vein-cross') && (home || many > 1 || chance(0.2))) {
      const touch = nodes.find((n) => n.vein && n.kind === 'ore' && nodes.some((q) => q.vein && q.vein.id !== n.vein!.id && Math.hypot(q.x - n.x, q.y - n.y) < 170));
      if (touch) { touch.mat = 'crossore'; touch.n = 1; touch.tier = tier; touch.hp = nodeHp('ore', tier, floor) * 1.3; }
    }
  }
  // Single ore, and plain rock between.
  const plenty = (guard ? 5 : 8) + (o.rested ? 3 : 0) + Math.min(3, Math.floor(floor / 4)), rocks = guard ? 4 : 7;
  for (let i = 0; i < plenty; i++) put('ore', pickOre(ores, rng), free(), m.special === 'drift' || (can('drift') && m.tier >= 2 && chance(0.06)) ? { drift: true } : {});
  for (let i = 0; i < rocks; i++) put('rock', undefined, free());

  // What is only sometimes there.
  const extra = (kind: NodeKind, mat: string | undefined, p: number, times = 1, more: Partial<NodeSpec> = {}): void => { for (let i = 0; i < times; i++) if (chance(p + o.luck)) put(kind, mat, free(), more); };
  if (can('fossil')) extra('fossil', 'fossil', m.special === 'bones' ? 0.8 : m.tier >= 2 ? 0.14 : 0.07, m.special === 'bones' ? 2 : 1);
  if (can('geode')) extra('geode', 'geode', m.special === 'chime' ? 0.75 : 0.07);
  if (can('shadow-ore') && floor >= 4) extra('shadow', 'shadowore', m.home === 'lamps' ? 0.95 : 0.6, m.home === 'lamps' ? 3 : 2);
  if (can('sleeper') || m.special === 'sleepers') extra('sleeper', ores[0][0], m.special === 'sleepers' ? 0.8 : 0.12, m.special === 'sleepers' ? 3 : 1);
  if (chance(0.035 + o.luck)) put('ore', 'heartcoal', free(), { n: 1 });
  if (can('room') || m.special === 'doors') extra('door', undefined, m.special === 'doors' ? 0.7 : 0.12, 1, { hidden: m.special === 'doors' ? undefined : true });
  if (can('sound')) extra('ore', ores[1]?.[0] ?? ores[0][0], 0.9, m.special === 'echo' ? 4 : 2, { hidden: true, n: 3 });
  if (m.special === 'barrels' && !guard) for (let i = 0; i < 3; i++) put('barrel', undefined, free());
  if (m.special === 'doors' && dark) for (let i = 0; i < 3; i++) put('post', undefined, free());
  // The rich seam, behind its gate on the second floor.
  if (floor === 2) { const gate = { x: m.special === 'belts' ? BOX.l + 20 : BOX.r - 10, y: 400 }, s = gate.x > 600 ? -1 : 1; for (const n of nodes) if (Math.abs(n.x - gate.x) < 86 && Math.abs(n.y - gate.y) < 92) n.x = gate.x + s * (92 + rng() * 20); put('gate', undefined, gate, { r: 40 }); }
  // The way down is under something plain, never the first thing you would hit.
  if (!guard) { const far = nodes.filter((n) => n.kind === 'rock' || (n.kind === 'ore' && !n.vein && !n.hidden)).sort((a, b) => Math.hypot(b.x - LIFT.x, b.y - LIFT.y) - Math.hypot(a.x - LIFT.x, a.y - LIFT.y)); const under = far[Math.floor(rng() * Math.ceil(far.length * 0.7))]; if (under) under.hatch = true; }

  // What lives here.
  const spot = (): { x: number; y: number } => { for (let i = 0; i < 30; i++) { const x = BOX.l + rng() * (BOX.r - BOX.l), y = BOX.t + rng() * (BOX.b - BOX.t); if (Math.hypot(x - LIFT.x, y - LIFT.y) > 300 && nodes.every((n) => Math.hypot(n.x - x, n.y - y) > n.r + 22)) return { x, y }; } return { x: BOX.l + rng() * 300, y: BOX.t + 20 }; };
  const many = guard ? 0 : Math.min(7, 2 + Math.floor((floor - 1) / 2) + (chance(0.4) ? 1 : 0));
  for (let i = 0; i < many; i++) foes.push({ kind: m.foes[Math.min(m.foes.length - 1, Math.floor(rng() * (floor < 3 ? 1.6 : 3)))], ...spot() });
  if (can('eater') && !guard && chance((m.home === 'eaters' ? 0.95 : 0.42) * hunger)) {
    foes.push({ kind: 'eater', ...spot(), ...(can('eater-shadow') && floor >= 4 && chance(0.25) ? { shadow: true as const } : can('eater-nose') && veins > 0 && chance(0.5) ? { nose: true as const } : {}) });
    if (m.home === 'eaters' && chance(0.5)) foes.push({ kind: 'eater', ...spot() });
  }

  // The ground itself.
  const oil: FloorPlan['oil'] = [], belts: FloorPlan['belts'] = [], props: FloorPlan['props'] = [];
  if (m.special === 'oil' || (can('keg-oil') && chance(0.12))) for (let i = 0; i < (m.special === 'oil' ? 3 : 1); i++) { const run: { x: number; y: number }[] = []; let x = BOX.l + rng() * (BOX.r - BOX.l), y = BOX.t + rng() * (BOX.b - BOX.t), a = rng() * 6.28; for (let k = 0; k < 14; k++) { run.push({ x, y }); a += (rng() - 0.5) * 0.9; x = Math.max(BOX.l, Math.min(BOX.r, x + Math.cos(a) * 34)); y = Math.max(BOX.t, Math.min(BOX.b, y + Math.sin(a) * 30)); } oil.push(run); }
  if (m.special === 'belts') for (const y of [250, 500]) belts.push({ x: 90, y: y + (rng() - 0.5) * 60, w: W - 180, dir: rng() < 0.5 ? 1 : -1 });
  if (m.special === 'props' || floor >= DEEP_FROM) for (const x of [250, 600, 950]) props.push({ x: x + (rng() - 0.5) * 90, y: 300 + rng() * 220 });
  return { floor, tier, dark, guard, nodes, foes, oil, belts, props, veins };
}
