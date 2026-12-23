import { isCheatMode } from '../data/Cheats';
import type { GemState } from './HubTypes';

/**
 * The mine: four floors of crystal under the Hub. One machine keeps it (the Hub's host, or your own when nobody else
 * is about) and everyone else is told. Everyone who did a fair share of the work is paid the whole reward, so company
 * only ever helps. Some crystals below the first floor are mimics; which ones is part of what the keeper keeps.
 */

export type GemKind = 'gem' | 'rock' | 'elder';
export interface GemDef {
  floor: number;
  kind: GemKind;
  /** Where it stands, in arena coordinates. */
  x: number;
  y: number;
  /** Size, px. */
  r: number;
  hp: number;
  /** Shards, to each miner. A mimic pays in corrupt shards instead. */
  pay: number;
  color: number;
  /** Seconds until it has grown back. */
  back: number;
}

export const FLOORS = 4;
/** Where somebody in a dungeon says they are: on no floor anyone else can see. */
export const DUNGEON_FLOOR = 5;

const gem = (floor: number, x: number, y: number, r: number, hp: number, pay: number, color: number, back: number): GemDef => ({ floor, kind: 'gem', x, y, r, hp, pay, color, back });
const rock = (floor: number, x: number, y: number, r = 24): GemDef => ({ floor, kind: 'rock', x, y, r, hp: 260 + floor * 90, pay: 1 + floor, color: 0x7d7690, back: 60 });

/**
 * Indices go over the wire: only ever append, and bump `HUB_VERSION` when you do. Each floor's first entry sits in the
 * arena's npc seat, so every kit can find it.
 */
export const GEMS: readonly GemDef[] = [
  gem(1, 480, 196, 50, 3200, 55, 0xc77dff, 180), gem(1, 236, 176, 36, 1300, 20, 0x4fc3ff, 100), gem(1, 724, 176, 36, 1300, 20, 0xff6b8a, 100),
  gem(1, 268, 432, 28, 700, 9, 0x5fe0a0, 70), gem(1, 692, 432, 28, 700, 9, 0xffc44d, 70),
  rock(1, 480, 452), rock(1, 836, 236),

  gem(2, 480, 184, 54, 4600, 90, 0x3fe0c8, 200), gem(2, 216, 206, 38, 1800, 32, 0x57a6ff, 110), gem(2, 744, 206, 38, 1800, 32, 0x9dff7a, 110),
  gem(2, 330, 424, 30, 1000, 15, 0x7ce8ff, 80), gem(2, 630, 424, 30, 1000, 15, 0xd6f25c, 80),
  rock(2, 146, 442), rock(2, 814, 442, 27), rock(2, 480, 330, 22),

  gem(3, 480, 200, 58, 6200, 140, 0xff5a3c, 220), gem(3, 250, 160, 40, 2400, 50, 0xff9a3c, 120), gem(3, 710, 160, 40, 2400, 50, 0xff4f86, 120),
  gem(3, 226, 412, 32, 1300, 24, 0xffd04a, 90), gem(3, 734, 412, 32, 1300, 24, 0xe85cff, 90),
  rock(3, 480, 440, 27), rock(3, 372, 330), rock(3, 588, 330),

  { floor: 4, kind: 'elder', x: 480, y: 214, r: 70, hp: 9000, pay: 60, color: 0x9a3cf0, back: 900 },
  gem(4, 196, 190, 42, 3000, 75, 0xb07cff, 130), gem(4, 764, 190, 42, 3000, 75, 0x6d7bff, 130), gem(4, 250, 440, 34, 1700, 36, 0xff7ce0, 100), gem(4, 710, 440, 34, 1700, 36, 0x8affea, 100),
  rock(4, 480, 470, 27), rock(4, 838, 440),
];

/** Every index on a floor, its npc-seat one first. */
export const floorGems = (floor: number): number[] => GEMS.flatMap((d, i) => (d.floor === floor ? [i] : []));

/** How likely a crystal on each floor is to have teeth. */
const MIMIC_CHANCE = [0, 0, 0.18, 0.28, 0.38];
/** A mimic is softer than the crystal it plays at: it does not stand still for you. */
const MIMIC_HP = 0.6;
/** Left alone this long, a mimic heals and plays dead again. */
const SETTLE_MS = 40_000;

export const gemMax = (i: number, g: GemState): number => Math.round(GEMS[i].hp * (g.m && GEMS[i].kind !== 'elder' ? MIMIC_HP : 1));
export const isAwake = (i: number, g: GemState): boolean => !!g.m && !g.back && g.hp < gemMax(i, g);

/** What breaking one pays each miner. */
export function reward(i: number, mimic: boolean): { shards: number; corrupt: number; fuel: number } {
  const d = GEMS[i];
  if (d.kind === 'elder') return { shards: 0, corrupt: d.pay, fuel: 3 };
  return mimic ? { shards: 0, corrupt: Math.max(4, Math.round(d.pay * 0.4)), fuel: 0 } : { shards: d.pay, corrupt: 0, fuel: 0 };
}

/** The chance of a dungeon's trapdoor under it. Cheat mode always finds one under a rock, for trying them out. */
export const trapdoorChance = (i: number): number => (GEMS[i].kind === 'elder' ? 0 : GEMS[i].kind === 'rock' ? (isCheatMode() ? 1 : 0.1) : 0.03);

/** The share of a gem you must break to be paid for it. */
export const SHARE = 0.06;
/** No one blow, however it was dealt, takes more than this. */
export const MAX_BLOW = 400;
/** The most one player can report at once: a quarter second of the wildest combo. */
const MAX_REPORT = 1600;

function grown(i: number): GemState {
  const d = GEMS[i], g: GemState = { hp: 0, back: 0, by: {} };
  if (d.kind === 'elder' || (d.kind === 'gem' && Math.random() < MIMIC_CHANCE[d.floor])) g.m = 1;
  g.hp = gemMax(i, g);
  return g;
}
export const freshGems = (): GemState[] => GEMS.map((_, i) => grown(i));

export function cleanGems(v: unknown): GemState[] {
  const list = Array.isArray(v) ? (v as Partial<GemState>[]) : [];
  return GEMS.map((d, i) => {
    const g = list[i];
    const by: Record<string, number> = {};
    for (const [k, n] of Object.entries(g?.by ?? {}).slice(0, 40)) if (typeof n === 'number' && n > 0) by[k.slice(0, 24)] = Math.min(d.hp, n);
    const out: GemState = { hp: 0, back: typeof g?.back === 'number' && g.back > 0 ? g.back : 0, by };
    if (d.kind === 'elder' || (d.kind === 'gem' && g?.m)) out.m = 1;
    const max = gemMax(i, out);
    out.hp = typeof g?.hp === 'number' && g.hp >= 0 ? Math.min(max, g.hp) : max;
    return out;
  });
}

/** Work a gem. Returns who is paid when this broke it, else null. */
export function digGem(gems: GemState[], i: number, who: string, amount: number, now: number): string[] | null {
  const g = gems[i], d = GEMS[i];
  if (!g || !d || g.back || !(amount > 0)) return null;
  const a = Math.min(amount, MAX_REPORT, g.hp);
  g.hp -= a;
  g.by[who] = (g.by[who] ?? 0) + a;
  if (g.hp > 0) return null;
  const need = gemMax(i, g) * SHARE, pay = Object.keys(g.by).filter((k) => g.by[k] >= need);
  g.back = now + d.back * 1000;
  g.by = {};
  return pay;
}

/** `struck`: when each was last hit, on the keeper's clock. Mimics nobody is fighting settle down again. */
export function growGems(gems: GemState[], struck: Map<number, number>, now: number): void {
  gems.forEach((g, i) => {
    if (g.back) { if (now >= g.back) gems[i] = grown(i); return; }
    if (!isAwake(i, g)) return;
    const at = struck.get(i);
    // Handed over from another keeper mid-fight: the clock starts here.
    if (at === undefined) struck.set(i, now);
    else if (now - at > SETTLE_MS) { g.hp = gemMax(i, g); g.by = {}; }
  });
}

/**
 * Whichever crystal on a floor still wants work, trying `first` first; -1 when there is none. The regulars leave rocks
 * and the Elder alone, and know a sleeping mimic when they see one.
 */
export function standing(gems: GemState[], floor: number, first: number): number {
  const all = floorGems(floor);
  for (let k = 0; k < all.length; k++) {
    const i = all[(first + k) % all.length], g = gems[i];
    if (GEMS[i].kind === 'gem' && !g.back && (!g.m || isAwake(i, g))) return i;
  }
  return -1;
}
