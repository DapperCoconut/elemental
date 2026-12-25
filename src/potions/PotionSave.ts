import { isCheatMode, saveKey } from '../data/Cheats';
import { bindBoosts } from '../data/PlayerData';
import {
  BASE_LIMIT, bottleKey, brew, Brew, Drunk, getPotion, MAX_CURES, mixOf, parseBottle, POTIONS, PotionSize, rollGamble, SIZES, TIMED, useOf,
} from './PotionDefs';

/**
 * Whose potions are whose: one bag for the whole profile, whichever mode or campaign slot found them. Potions that have
 * been drunk are here too, with the fights or the minutes they have left. Perma-potions belong to a campaign slot and
 * live in `IslesSave`; the campaign hands them over through `campaignPerma`.
 */

const BASE = 'elemental_potions';

/** The isles an invasion can escape from: each has a Vile Crate of its own. */
export type JourneyIsle = 'fire' | 'water' | 'life' | 'air' | 'earth' | 'electricity' | 'slime' | 'fate' | 'sound' | 'light';
export type CrateId = 'treasure-common' | 'treasure-rare' | 'treasure-epic' | 'treasure-legend' | 'item-common' | 'item-rare' | 'item-epic' | 'item-legend' | 'vile' | `vile-${JourneyIsle}`;

interface PotionRecord {
  v: 1;
  bag: Record<string, number>;
  drunk: Drunk[];
  /** Milliseconds of play left, by potion id, and whether it is the X kind. */
  timed: Record<string, { ms: number; k: number }>;
  cures: number;
  growth: number;
  /** HP from Growth Potions. */
  hp: number;
  crates: Partial<Record<CrateId, number>>;
  /** A Sea Potion at work: which fish, how many catches it still has, how hard it pulls. */
  sea: { fish: string; left: number; pull: number } | null;
  /** The Hub pool is another isle's water for this much longer. */
  pool: { isle: string; ms: number } | null;
  /** Cheat profiles: how far down `POTIONS` this one has been stocked. */
  stocked?: number;
}

const fresh = (): PotionRecord => ({ v: 1, bag: {}, drunk: [], timed: {}, cures: 0, growth: 0, hp: 0, crates: {}, sea: null, pool: null });

let cache: PotionRecord | null = null;
let cacheKey = '';

function load(): PotionRecord {
  const k = saveKey(BASE);
  if (cache && cacheKey === k) return cache;
  let p: Partial<PotionRecord> | null = null;
  try { p = JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { /* corrupted: start fresh */ }
  cache = { ...fresh(), ...(p ?? {}) };
  cache.bag = Object.fromEntries(Object.entries(cache.bag).filter(([key, n]) => n > 0 && parseBottle(key)));
  cacheKey = k;
  // One from before the splash potions had everything above them.
  if (isCheatMode()) stockCheats(cache, p ? cache.stocked ?? POTIONS.findIndex((d) => d.id === 'blast') : 0);
  return cache;
}
export function persist(): void {
  if (!cache) return;
  try { localStorage.setItem(cacheKey, JSON.stringify(cache)); } catch { /* storage full */ }
}

/** A cheat profile starts with plenty of everything, and is given plenty of whatever is new. */
function stockCheats(r: PotionRecord, from: number): void {
  r.stocked = POTIONS.length;
  for (const p of POTIONS.slice(from)) {
    if (p.id === 'chalice') continue;
    for (const s of (p.oneSize ? ['b'] : ['l', 'b', 'g']) as PotionSize[]) r.bag[bottleKey([p.id], s)] = 20;
    if (p.xText) r.bag[bottleKey([p.id], 'x')] = 20;
  }
}

// ── The bag ────────────────────────────────────────────────────────────

export const bag = (): Readonly<Record<string, number>> => load().bag;
export const countOf = (key: string): number => load().bag[key] ?? 0;

export function givePotion(key: string, n = 1): void {
  if (!parseBottle(key) || n <= 0) return;
  const b = load().bag;
  b[key] = (b[key] ?? 0) + n;
  persist();
}
export function takePotion(key: string, n = 1): boolean {
  const b = load().bag;
  if ((b[key] ?? 0) < n) return false;
  b[key] -= n;
  if (b[key] <= 0) delete b[key];
  persist();
  return true;
}

// ── Crates ─────────────────────────────────────────────────────────────

/** Paid and not opened yet: `CrateOpener` empties this as soon as the screen allows. */
export const crates = (): Readonly<Partial<Record<CrateId, number>>> => load().crates;
export function giveCrate(id: CrateId, n = 1): void { const c = load().crates; c[id] = (c[id] ?? 0) + n; persist(); }
export function takeCrate(id: CrateId): boolean {
  const c = load().crates;
  if (!c[id]) return false;
  c[id]! -= 1;
  if (!c[id]) delete c[id];
  persist();
  return true;
}

// ── Drinking ───────────────────────────────────────────────────────────

/** What the campaign adds while you are in it: the slot's perma-potions. Set by `IslesSave`. */
let permaOf: () => Drunk[] = () => [];
export function bindPerma(fn: () => Drunk[]): void { permaOf = fn; }

export const drunk = (): readonly Drunk[] => load().drunk;
/** What is drunk, as bottles, for showing to somebody else. */
export const drunkKeys = (): string[] => load().drunk.map((d) => bottleKey(d.gamble ? ['gamble'] : d.parts, d.x ? 'x' : 'b'));
/** The same, from another player's machine. */
export const cleanKeys = (v: unknown): string[] => (Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string' && !!parseBottle(k)).slice(0, 12) : []);
export const potionLimit = (): number => BASE_LIMIT + Math.min(MAX_CURES, load().cures);
export const curesUsed = (): number => load().cures;
export const growthUsed = (): number => load().growth;
export const GROWTH_MAX = 5;
/** Potions past the limit, were one more kind drunk. */
export const intoxicationAfter = (key: string): number => Math.max(0, load().drunk.length + (alreadyDrunk(key) ? 0 : 1) - potionLimit());

const same = (d: Drunk, parts: string[], x: boolean): boolean => !d.gamble && !!d.x === x && d.parts.join('+') === parts.join('+');
function alreadyDrunk(key: string): boolean {
  const b = parseBottle(key);
  return !!b && b.parts[0] !== 'gamble' && load().drunk.some((d) => same(d, b.parts, b.size === 'x'));
}

/** Why this cannot be drunk from the bag right now, or null. */
export function drinkBlocker(key: string): string | null {
  const b = parseBottle(key);
  if (!b || countOf(key) < 1) return 'You have none left.';
  const r = load(), id = b.parts[0];
  if (id === 'growth' && r.growth >= GROWTH_MAX) return 'You have grown as much as you can.';
  if (id === 'cure' && r.cures >= MAX_CURES) return 'You are as cured as you can be.';
  const u = useOf(key);
  if (u === 'quest') return 'Pour it on a quest, from the Quests tab.';
  if (id === 'respite') return 'It waits until you die.';
  if (id === 'chalice') return 'Pour a potion into it, from the Campaign tab.';
  if (id === 'blast') return 'Throw it at the rocks of the Hub\'s mine.';
  if (id === 'weaken') return 'Throw it at a campaign foe before the fight.';
  if (u === 'inert') return 'It does nothing yet.';
  if (b.isle) return 'Use it at the pool in the Hub.';
  return null;
}

/** Drink one. `charm` is the extra charm for a Harmony Potion; `fish` the one a Sea Potion calls. Returns what happened, or null. */
export function drink(key: string, o: { charm?: string; fish?: string } = {}): string | null {
  const b = parseBottle(key);
  if (!b || drinkBlocker(key)) return null;
  const r = load(), x = b.size === 'x', id = b.parts[0], use = useOf(key);
  if (id === 'harmony' && !o.charm) return null;
  if (id === 'sea' && !o.fish) return null;
  takePotion(key);
  let say = '';
  if (use === 'fight') {
    const fights = SIZES[b.size].fights;
    if (id === 'gamble') {
      const parts = rollGamble();
      r.drunk.push({ parts, ...(x ? { x } : {}), left: fights, gamble: true });
      say = `It turned into ${parts.map((p) => getPotion(p)!.name).join(' and ')}.`;
    } else {
      const had = r.drunk.find((d) => same(d, b.parts, x));
      if (had) { had.left += fights; if (o.charm) had.charm = o.charm; }
      else r.drunk.push({ parts: b.parts, ...(x ? { x } : {}), left: fights, ...(o.charm ? { charm: o.charm } : {}) });
      say = `Ready for your next ${had ? had.left : fights === 1 ? 'fight' : fights} ${had || fights > 1 ? 'fights' : ''}`.trim() + '.';
      if (id === 'charge') for (const t of Object.values(r.timed)) t.ms += (x ? 20 : 10) * 60_000;
    }
  } else if (use === 'timed') {
    // A mixture runs each half at its diluted strength; a stronger one already running is not weakened by it.
    const k = (x ? 2 : 1) * (b.parts.length > 1 ? 0.75 : 1);
    for (const p of b.parts) { const had = r.timed[p]; r.timed[p] = { ms: (had?.ms ?? 0) + SIZES[b.size].minutes * 60_000, k: Math.max(k, had?.k ?? 0) }; }
    say = `Running for ${SIZES[b.size].minutes} minutes.`;
  } else if (id === 'growth') { r.growth++; r.hp += x ? 20 : 10; say = `+${x ? 20 : 10} max HP, for good. ${GROWTH_MAX - r.growth} left in you.`; }
  else if (id === 'cure') { r.cures++; say = `You can hold ${potionLimit()} potions now.`; }
  else if (id === 'sea') { r.sea = { fish: o.fish!, left: x ? 8 : 5, pull: x ? 12 : 4 }; say = `Your next ${r.sea.left} catches lean that way.`; }
  persist();
  return say;
}

/** Pour away a potion that has been drunk. */
export function pourAway(i: number): void { load().drunk.splice(i, 1); persist(); }

/** A fight has ended: everything drunk has one fight less. Returns the potions that ran out. */
export function spendFight(): Drunk[] {
  const r = load();
  for (const d of r.drunk) d.left--;
  const out = r.drunk.filter((d) => d.left <= 0);
  r.drunk = r.drunk.filter((d) => d.left > 0);
  persist();
  return out;
}

export const currentBrew = (campaign: boolean): Brew => brew(load().drunk, potionLimit(), campaign ? permaOf() : []);
/** Max HP from Growth Potions, wherever potions work. */
export const growthHp = (): number => load().hp;

// ── The clock ──────────────────────────────────────────────────────────

/** Minutes only pass while the game is being played: called with real milliseconds by the HUD. */
export function tickTimed(ms: number): string[] {
  const r = load(), done: string[] = [];
  let any = false;
  for (const id of Object.keys(r.timed)) { any = true; r.timed[id].ms -= ms; if (r.timed[id].ms <= 0) { delete r.timed[id]; done.push(id); } }
  if (r.pool) { any = true; r.pool.ms -= ms; if (r.pool.ms <= 0) { r.pool = null; done.push('pool'); } }
  if (any) persist();
  return done;
}
export const timed = (): Readonly<PotionRecord['timed']> => load().timed;

/** 0 when it is not running, 1 for an ordinary one, 2 for the X kind (0.75 / 1.5 when mixed). Campaign perma-potions count there. */
export function timedPower(id: string, campaign = false): number {
  const own = load().timed[id]?.k ?? 0;
  if (!campaign || !TIMED.includes(id)) return own;
  return Math.max(own, ...permaOf().filter((d) => d.parts.includes(id)).map((d) => (d.x ? 2 : 1) * (d.parts.length > 1 ? 0.75 : 1)));
}
const between = (k: number, one: number, two: number): number => (k <= 0 ? 0 : k <= 1 ? one * k : one + (two - one) * (k - 1));
/** Multiplies anything earned. */
export const earnMult = (campaign = false): number => 1 + between(timedPower('economy', campaign), 0.25, 0.6);
export const earned = (n: number, campaign = false): number => (n > 0 ? Math.round(n * earnMult(campaign)) : n);
export const progressMult = (): number => 1 + between(timedPower('progression'), 0.5, 1);
export const huskMult = (): number => 1 + between(timedPower('slayer'), 0.3, 0.7);
export const rockMult = (): number => 1 + between(timedPower('mining'), 1, 2);
export const biteSpeed = (campaign = false): number => 1 + between(timedPower('angler', campaign), 1, 2);
export const fishLuck = (campaign = false): number => 1 + between(timedPower('angler', campaign), 1, 3);

// ── Fishing ────────────────────────────────────────────────────────────

export const seaCall = (): Readonly<NonNullable<PotionRecord['sea']>> | null => load().sea;
export function spendSea(): void { const r = load(); if (r.sea && --r.sea.left <= 0) r.sea = null; persist(); }
export const poolIsle = (): string | null => load().pool?.isle ?? null;
export const poolMs = (): number => load().pool?.ms ?? 0;
export function changePool(key: string): boolean {
  const isle = parseBottle(key)?.isle;
  if (!isle || !takePotion(key)) return false;
  load().pool = { isle, ms: 10 * 60_000 };
  persist();
  return true;
}

// ── The Lab ────────────────────────────────────────────────────────────

/** Mix two bottles into one that lasts as long as either. */
export function mix(a: string, b: string): string | null {
  const m = mixOf(a, b);
  if ('why' in m || countOf(a) < 1 || countOf(b) < 1) return null;
  takePotion(a); takePotion(b); givePotion(m.key);
  return m.key;
}

bindBoosts({ earn: () => earnMult(), progress: () => progressMult() });
