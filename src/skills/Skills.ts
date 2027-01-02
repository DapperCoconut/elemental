import { isCheatMode, saveKey } from '../data/Cheats';

/**
 * The five skills: who is at what level, and everything gathered by them. One save for the profile, shared by every campaign
 * slot and the Hub. Kept free of game imports, since `IslesSave` and the Hub both read it. What each level opens is in `Ladders.ts`.
 */

export type SkillId = 'mining' | 'fishing' | 'gardening' | 'seafaring' | 'crafting';
export const SKILLS: readonly { id: SkillId; name: string; color: number; text: string }[] = [
  { id: 'mining', name: 'Mining', color: 0xe8a04a, text: 'Fight down through the mines of the courts and dig out what is in the walls.' },
  { id: 'fishing', name: 'Fishing', color: 0x4ab8e8, text: 'Read the water, pick your shadow, and hold on.' },
  { id: 'gardening', name: 'Gardening', color: 0x7ac94a, text: 'Plant, feed, and come back tomorrow for something that was not there before.' },
  { id: 'seafaring', name: 'Seafaring', color: 0x6a8af0, text: 'Ride the currents, strip the wrecks, and go where the charts stop.' },
  { id: 'crafting', name: 'Crafting', color: 0xd86ae0, text: 'Where all the rest is turned into tools, potions and ships.' },
];
export const SKILL_IDS = SKILLS.map((s) => s.id);
export const skillDef = (id: SkillId): (typeof SKILLS)[number] => SKILLS.find((s) => s.id === id)!;
export const MAX_LEVEL = 99;

/** What one more level costs: about ten hours to 99, half of it past level 72. */
const step = (l: number): number => Math.round(20 + 0.34 * l * l);
const TABLE: number[] = [0, 0];
for (let l = 1; l < MAX_LEVEL; l++) TABLE[l + 1] = TABLE[l] + step(l);
/** All the xp that reaching a level takes. */
export const xpFor = (level: number): number => TABLE[Math.max(1, Math.min(MAX_LEVEL, level))];
export function levelAt(xp: number): number { let l = 1; while (l < MAX_LEVEL && xp >= TABLE[l + 1]) l++; return l; }

// ── The save ───────────────────────────────────────────────────────────

export interface Bed {
  seed: string;
  at: number;
  got: string[];
  bees?: true;
  kills?: number;
  fed?: number;
  again?: number;
  /** Compost dug in before it was planted: 1 to 3. */
  soil?: number;
  /** What a grub has eaten of it so far, and when it came. */
  grub?: { at: number; ate: number };
  /** The bed that holds the other half of a giant. */
  giant?: string;
  /** Crossed with a neighbour: what it will turn out to be. */
  cross?: string;
  grade?: number;
  /** Halfway has been seen to: 1, and 2 when it came up strange. A strange one bears double or nothing. */
  half?: 1 | 2; odd?: 1 | -1;
  /** Neighbours it has already had its chance with, as a giant or a cross. */
  tried?: string[];
  /** A shade plant that lost its shade: when. It waits. */
  dark?: number;
  /** Leaves of a beanstalk climbed. */
  leaf?: number;
  /** Extra harvest squashed out of grubs, as a share. */
  plus?: number;
  /** A Grub Queen has the harvest in her. */
  queen?: true;
  tapped?: true;
  /** A giant that has pulled up its roots: 1 loose, 2 held down. */
  walk?: 1 | 2;
  /** Lure leaf was put on it. */
  lured?: true;
}
export interface Job { id: string; skill: SkillId | 'hunting'; what: string; count: number; n: number; text: string; rank: number; xp: number; marks: number }
export interface DigRun {
  site: string; floor: number; hp: number; kegs: number; bait: number; haul: string[]; best: number;
  /** Floors left of the potion being drunk down here. */
  brew: number;
  /** The vein followed down from the floor above: how many floors it has come. */
  vein: number;
  /** What the chained Eater has in it. */
  pet: { ate: Record<string, number>; r: number } | null;
  xp: number;
}
export interface SkillSave {
  v: 1;
  xp: Record<SkillId, number>;
  /** Everything gathered and not yet used, by material id. Fish are in here too. */
  mats: Record<string, number>;
  /** All that was ever gathered of each: recipes open by it. */
  ever: Record<string, number>;
  /** Tool id to how good it is (1 up). */
  tools: Record<string, number>;
  sockets: Record<string, string[]>;
  seeds: Record<string, number>;
  beds: Record<string, Bed>;
  hives: Record<string, number>;
  bellows: Record<string, number>;
  /** How often each thing has been done. */
  n: Record<string, number>;
  /** One-time rewards already paid: checklist tiers, museum pages, level focuses. */
  paid: string[];
  dig: DigRun | null;
  job: Job | null;
  marks: number; streak: number; rank: number; bought: string[]; blocked: string[];
  /** Best grade of each fish and plant, 0 to 4, and how many since the last gold and diamond. */
  grades: Record<string, number>;
  dry: Record<string, number>;
  /** Crab traps and working nets by water, sprinklers by court, carts by mine: when each was last emptied. */
  left: Record<string, number>;
  cape: SkillId | 'master' | null; cape2: SkillId | null;
  /** The day a once-a-day thing was last done. */
  days: Record<string, number>;
  /** Fish let go, and how big they will be. */
  freed: Record<string, number>;
  /** The Snatcher of each water: what is in it, and since when its tag has been stealing for you. */
  bellies: Record<string, { ate: string[]; tag?: number }>;
  crew: number;
  /** Ship powers, cargo in the hold and the treasure map being followed. */
  power: string | null;
  cargo: { to: string; what: string; pay: number; until: number; hot?: true } | null;
  map: { x: number; y: number; tier: number } | null;
  /** Charted islands. */
  isles: string[];
  welcomed?: true;
  /** What each bed held last, and the compost it got, so one key can do it again. */
  lastBed: Record<string, { seed: string; soil: number }>;
  /** A potted plant being carried to another bed, and when it was lifted. */
  carry: { bed: Bed; at: number } | null;
}
const fresh = (): SkillSave => ({
  v: 1, xp: { mining: 0, fishing: 0, gardening: 0, seafaring: 0, crafting: 0 }, mats: {}, ever: {}, tools: {}, sockets: {}, seeds: { ashbloom: 2, flax: 2 }, beds: {}, hives: {}, bellows: {}, n: {}, paid: [], dig: null,
  job: null, marks: 0, streak: 0, rank: 0, bought: [], blocked: [], grades: {}, dry: {}, left: {}, cape: null, cape2: null, days: {}, freed: {}, bellies: {}, crew: 0, power: null, cargo: null, map: null, isles: [], lastBed: {}, carry: null,
});

let cache: SkillSave | null = null, cacheKey = '';
export function SK(): SkillSave {
  const k = saveKey('elemental_skills');
  if (cache && cacheKey === k) return cache;
  const d = fresh();
  let got: Partial<SkillSave> = {};
  try { const raw = localStorage.getItem(k); if (raw) got = JSON.parse(raw) as Partial<SkillSave>; } catch { /* unreadable: start clean */ }
  cache = { ...d, ...got, xp: { ...d.xp, ...(got.xp ?? {}) } };
  cacheKey = k;
  return cache;
}
export function keep(): void { if (cache) try { localStorage.setItem(cacheKey, JSON.stringify(cache)); } catch { /* storage full */ } }

// ── Levels ─────────────────────────────────────────────────────────────

/** A cheat save has everything open, but its real xp still counts up. */
export const realLevel = (id: SkillId): number => levelAt(SK().xp[id]);
export const level = (id: SkillId): number => (isCheatMode() ? MAX_LEVEL : realLevel(id));
export const totalLevel = (): number => SKILL_IDS.reduce((n, s) => n + realLevel(s), 0);
/** 0 to 1 of the way to the next level. */
export function towards(id: SkillId): number { const x = SK().xp[id], l = levelAt(x); return l >= MAX_LEVEL ? 1 : (x - TABLE[l]) / (TABLE[l + 1] - TABLE[l]); }
/** Half a percent more of everything a skill yields for each level of it, and what the cape and sockets add. */
export const bonus = (id: SkillId): number => 1 + level(id) * 0.005;

export interface Gain { skill: SkillId; xp: number; from: number; to: number }
type Hear = (g: Gain) => void;
const ears = new Set<Hear>();
export function onGain(f: Hear): () => void { ears.add(f); return () => { ears.delete(f); }; }
/** Earns xp, and tells whoever shows it. */
export function gain(skill: SkillId, xp: number): Gain {
  const s = SK(), from = levelAt(s.xp[skill]), n = Math.max(0, Math.round(xp * (1 + 0.05 * socketCount('xp'))));
  s.xp[skill] += n;
  const g: Gain = { skill, xp: n, from, to: levelAt(s.xp[skill]) };
  keep();
  if (n) for (const f of ears) f(g);
  return g;
}

// ── Materials and tools ────────────────────────────────────────────────

export const matCount = (id: string): number => SK().mats[id] ?? 0;
/** `found`: gathered, not bought or traded, so it counts towards recipes. */
export function addMat(id: string, n: number, found = true): void {
  const s = SK();
  s.mats[id] = Math.max(0, (s.mats[id] ?? 0) + n);
  if (!s.mats[id]) delete s.mats[id];
  if (n > 0 && found) s.ever[id] = (s.ever[id] ?? 0) + n;
  keep();
}
export const everHad = (id: string): number => SK().ever[id] ?? 0;
export const tool = (id: string): number => SK().tools[id] ?? 0;
export type Socket = 'fast' | 'luck' | 'yield' | 'xp';
/** How many stones of a kind are set, in one tool or in all of them. */
export function socketCount(kind: Socket, toolId?: string): number {
  const all = SK().sockets;
  return (toolId ? [all[toolId] ?? []] : Object.values(all)).reduce((n, l) => n + l.filter((x) => x === kind).length, 0);
}

export const today = (): number => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000); };
export const doneToday = (id: string): boolean => SK().days[id] === today();
export function markToday(id: string): void { SK().days[id] = today(); keep(); }

/** A cape's perk is on: the one worn, and with the Master's Cape a second. */
export const wears = (s: SkillId): boolean => { const k = SK(); return k.cape === s || (k.cape === 'master' && k.cape2 === s); };
