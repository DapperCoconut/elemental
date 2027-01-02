import { isElementUnlocked, recordMasteryBest, unlockElement } from '../data/PlayerData';
import { saveKey, isCheatMode } from '../data/Cheats';
import type { Cond, Pt } from './IslesTypes';
import { FISH, RODS } from './content/stores';
import { legacyWorth } from './legacyWorth';
import { bindCampaignPay } from '../potions/Crates';
import { Drunk, parseBottle, rollGamble, useOf } from '../potions/PotionDefs';
import { freshTrades, TradeState } from './trades/TradeState';
import { moveTrades } from '../skills/Move';
import { addMat, matCount } from '../skills/Skills';
import { Boat, freshBoat, fromOldBoat } from './sea/ShipBlocks';
import type { RuneState } from './sea/Runes';
import { bag, bindPerma, givePotion, takePotion } from '../potions/PotionSave';

/**
 * The Ten Isles save — three slots in one localStorage record, the campaign's old shape.
 *
 * Everything the world remembers lives on the slot: where you stood, what you own, which courts
 * are free, every quest stage. `test(cond)` answers the `Cond` queries content is written in,
 * so dialogue, exits and POIs never reach into this file's fields themselves.
 */

const BASE = 'elemental_isles';
const key = () => saveKey(BASE);

export interface QuestState {
  stage: number;
  done?: boolean;
  /** Counter for the current stage (fish landed, pickups taken). */
  n?: number;
  /** Pickup spot indices already taken this stage. */
  took?: number[];
  /** Vile Potions poured on it, and whether a Swift-Skip has been. */
  vile?: number;
  skipped?: boolean;
}

export interface IslesSlot {
  v: 1;
  name: string;
  createdAt: number;
  /** The element you walk and fight as. */
  element: string;
  area: string;
  pos: Pt;
  coins: number;
  keys: number;
  orbs: number;
  encounters: string[];
  princes: string[];
  monarchs: string[];
  quests: Record<string, QuestState>;
  flags: string[];
  /** Fish and rods, by id. (Potions belong to the whole profile: see `PotionSave`.) */
  inv: Record<string, number>;
  rod: string | null;
  /** Who has handed over a Chalice of Eternity: monarchs, `obsidian-king` and `fallen-king`. One each, for good. */
  cups: string[];
  /** What has been poured into them. Never more than there are cups. */
  perma: Drunk[];
  /** Foes a Splash Weakening Potion has been thrown at, by encounter, prince or monarch id. Each waits for its next fight. */
  weak: string[];
  fishLog: Record<string, { count: number; best: number }>;
  /** element → node → level. Mastery is stored as `<node>*` = 1. */
  genes: Record<string, Record<string, number>>;
  /** The ship you built, and what is lying in the yard. */
  boat: Boat;
  /** The seven rune stones of the Seas of Oblivion, by sin. */
  runes: Record<string, RuneState>;
  wastesBest: number;
  /** Areas whose waystone has been touched — fast travel targets. */
  waystones: string[];
  chests: string[];
  /**
   * True inside the Fall (hard mode). `encounters` / `princes` / `monarchs` and the world flags always
   * describe the world you are standing in; the other world's wait in `shelf`. Flip it with `setFall`.
   */
  hard: boolean;
  /** The other world's progress — the waking world's while you are in the Fall, the Fall's while awake. */
  shelf: WorldProgress;
  /** Fights won / lost, for the journal. `quelled` revolts put down, `reclaimed` courts won back from anarchy. */
  stats: { wins: number; losses: number; fish: number; voyages: number; sunk: number; quelled: number; reclaimed: number };
  /** Courts in revolt or anarchy *in the world you are standing in*, by court id (see `systems/Unrest`). */
  unrest: Record<string, CourtUnrest>;
  /** Before the skills: read once, by `skills/Move.ts`, and never written again. */
  trades: TradeState;
  tradesMoved?: boolean;
  /** Fights left before the next revolt breaks out. -1: not yet rolled (too few courts are free). */
  unrestClock: number;
}

/**
 * A freed court that is being taken back. A `revolt` is one agitator and a fuse; let the fuse run out (or
 * lose to the agitator) and it becomes `anarchy`: insurgents in the streets, a ringleader, and a dark market.
 */
export interface CourtUnrest {
  state: 'revolt' | 'anarchy';
  /** Fixes who rose, what they fight with and where they stand — the same every visit. */
  seed: number;
  /** Revolt: fights you may fight elsewhere before it boils over. */
  fuse: number;
  /** Anarchy: indices of the insurgents already beaten. */
  down: number[];
  /** It began after the Obsidian King fell: everyone in it is stronger. */
  strong: boolean;
}

/** The part of a save that differs between the waking world and the Fall. */
export interface WorldProgress {
  encounters: string[];
  princes: string[];
  monarchs: string[];
  /** Only the world-state flags (`isWorldFlag`). */
  flags: string[];
  unrest?: Record<string, CourtUnrest>;
  unrestClock?: number;
}

/**
 * Flags that say how far a world has been freed — these swap with the progress lists when you step into
 * or out of the Fall. Every other flag (cutscenes seen, levers, dialogue, the meteor) is the player's and stays.
 */
export const isWorldFlag = (f: string): boolean =>
  f.startsWith('freed-') || f.startsWith('broken-') || f === 'shroud-broken' || f === 'king-fallen';

/** Set (for good) the first time the Obsidian King falls: the second star is down, and Fallpoint can be reached. */
export const FLAG_STAR_FELL = 'star-fell';
/** The meteor's locks have been turned. */
export const FLAG_METEOR_OPEN = 'meteor-open';
/** The Fallen King has been beaten inside the Fall. */
export const FLAG_FALL_WON = 'fall-won';

interface IslesData {
  activeSlot: number | null;
  slots: (IslesSlot | null)[];
}

export const SLOT_COUNT = 3;

let cache: IslesData | null = null;
let cacheKey = '';

function load(): IslesData {
  const k = key();
  if (cache && cacheKey === k) return cache;
  let data: IslesData = { activeSlot: null, slots: [null, null, null] };
  try {
    const raw = localStorage.getItem(k);
    if (raw) {
      const parsed = JSON.parse(raw) as IslesData;
      if (parsed && Array.isArray(parsed.slots)) data = parsed;
    }
  } catch { /* corrupt or unavailable — start clean */ }
  while (data.slots.length < SLOT_COUNT) data.slots.push(null);
  data.slots = data.slots.map((s) => (s ? normalise(s) : null));
  cache = data;
  cacheKey = k;
  if (migrated) { migrated = false; persist(); }
  return data;
}

const HELD = new Set([...FISH.map((f) => f.id), ...RODS.map((r) => r.id)]);
let migrated = false;

/** Fill any field an older save is missing, so content can add fields freely. */
function normalise(s: IslesSlot): IslesSlot {
  const d = freshSlot(s.name ?? 'Wanderer', s.element ?? 'fire');
  const out: IslesSlot = {
    ...d, ...s,
    boat: { ...d.boat, ...(s.boat ?? {}) },
    runes: { ...(s.runes ?? {}) },
    stats: { ...d.stats, ...(s.stats ?? {}) },
    shelf: { ...d.shelf, ...(s.shelf ?? {}) },
    trades: { ...d.trades, ...(s.trades ?? {}) },
    tradesMoved: !!s.tradesMoved,
  };
  // A boat bought by name is the same boat in blocks, and the upgrades that became blocks are paid back.
  const old = s.boat as { owned?: string | null; upgrades?: Record<string, number>; cells?: unknown } | undefined;
  if (old && !old.cells) {
    const was = fromOldBoat(old);
    out.boat = { ...out.boat, ...was.boat };
    out.coins += was.coins;
    delete (out.boat as { owned?: unknown }).owned;
    migrated = true;
  }
  // Items, artifacts, meals and most of the fish are gone. What a save held is bought back, and every crown it had taken is a Chalice.
  if (!s.cups) {
    out.inv = {};
    for (const [id, n] of Object.entries(s.inv ?? {})) {
      if (HELD.has(id)) out.inv[id] = n;
      else if (n > 0) out.coins += legacyWorth(id) * n;
    }
    out.fishLog = Object.fromEntries(Object.entries(out.fishLog).filter(([id]) => HELD.has(id)));
    if (out.rod && !HELD.has(out.rod)) out.rod = null;
    out.cups = [...new Set([...out.monarchs, ...out.shelf.monarchs])];
    if (out.cups.includes('obsidian-king')) givePotion('cure:b');
    if (out.flags.includes(FLAG_FALL_WON)) out.cups.push('fallen-king');
    for (const k of ['items', 'itemsV2', 'charms', 'artifact', 'meal']) delete (out as unknown as Record<string, unknown>)[k];
    migrated = true;
  }
  // Whoever beat the King before he gave these is owed them.
  for (const [cup, el] of [['obsidian-king', 'astra'], ['fallen-king', 'immortality']]) if (out.cups.includes(cup) && !isElementUnlocked(el)) unlockElement(el);
  if (out.cups.includes('fallen-king')) recordMasteryBest('justice', 'realityShard', 1);
  // The courts' trades became the skills, which belong to the player and not to one campaign. What was here stays here, marked as moved.
  if (!out.tradesMoved) { out.tradesMoved = true; if (s.trades) out.coins += moveTrades(out.trades); migrated = true; }
  // A save that beat the King before the meteor existed: the star has fallen for it too.
  const kingDown = (out.hard ? out.shelf.flags : out.flags).includes('king-fallen');
  if (kingDown && !out.flags.includes(FLAG_STAR_FELL)) out.flags.push(FLAG_STAR_FELL);
  return out;
}

export function persist(): void {
  if (!cache) return;
  try { localStorage.setItem(cacheKey, JSON.stringify(cache)); } catch { /* storage full */ }
}

export function freshSlot(name: string, element: string): IslesSlot {
  return {
    v: 1, name, createdAt: Date.now(), element,
    area: 'emberport', pos: { x: -1, y: -1 },
    coins: 60, keys: 0, orbs: 0,
    encounters: [], princes: [], monarchs: [],
    quests: {}, flags: [], inv: {}, rod: null, cups: [], perma: [], weak: [],
    fishLog: {}, genes: {},
    boat: freshBoat(), runes: {},
    wastesBest: 0, waystones: ['emberport'], chests: [], hard: false,
    shelf: { encounters: [], princes: [], monarchs: [], flags: [] },
    stats: { wins: 0, losses: 0, fish: 0, voyages: 0, sunk: 0, quelled: 0, reclaimed: 0 },
    unrest: {}, unrestClock: -1, trades: freshTrades(), tradesMoved: true,
  };
}

export function slots(): (IslesSlot | null)[] { return load().slots; }

export function activeIndex(): number { return load().activeSlot ?? 0; }

export function setActive(i: number): void {
  load().activeSlot = i;
  persist();
}

export function createSlot(i: number, name: string, element: string): IslesSlot {
  const data = load();
  const s = freshSlot(name, element);
  data.slots[i] = s;
  data.activeSlot = i;
  persist();
  return s;
}

export function deleteSlot(i: number): void {
  const data = load();
  data.slots[i] = null;
  if (data.activeSlot === i) data.activeSlot = null;
  persist();
}

// ── Visiting (co-op) ───────────────────────────────────────────────────

/**
 * The part of a slot that is *the world* rather than *the player*: what has been beaten and freed, quest
 * stages, flags, chests, where you are standing. A co-op guest walks the host's world with their own
 * pockets, so while visiting these fields come from the host's snapshot and everything else — coins, orbs,
 * keys, items, genes, the boat, the element — stays the guest's own.
 */
const WORLD_KEYS = new Set<string>([
  'encounters', 'princes', 'monarchs', 'quests', 'flags', 'unrest', 'unrestClock', 'hard', 'shelf', 'chests', 'waystones', 'area', 'pos',
]);

export type VisitWorld = Pick<IslesSlot,
  'encounters' | 'princes' | 'monarchs' | 'quests' | 'flags' | 'unrest' | 'unrestClock' | 'hard' | 'shelf' | 'chests' | 'waystones' | 'area' | 'pos'>;

let visit: VisitWorld | null = null;
let visitView: { slot: IslesSlot; view: IslesSlot } | null = null;

/**
 * Walk someone else's world (`null` to come home). Nothing written to the world while visiting is ever
 * saved: it lands on the snapshot, which the host replaces with the truth a moment later.
 */
export function setVisiting(world: VisitWorld | null): void {
  visit = world;
  visitView = null;
}
export const isVisiting = (): boolean => visit !== null;
/** Swap in a fresh snapshot from the host without losing where the visitor is standing. */
export function refreshVisit(world: Omit<VisitWorld, 'area' | 'pos'>): void {
  if (!visit) return;
  visit = { ...world, area: visit.area, pos: visit.pos };
  visitView = null;
}

/** The live slot. Throws only if nothing was ever created — scenes guard with `hasActive()`. */
export function S(): IslesSlot {
  const data = load();
  const s = data.slots[data.activeSlot ?? 0];
  if (!s) throw new Error('No active Isles slot');
  if (!visit) return s;
  if (visitView?.slot !== s) {
    const world = visit as unknown as Record<string, unknown>;
    const view = new Proxy(s, {
      get: (t, k) => (typeof k === 'string' && WORLD_KEYS.has(k) ? world[k] : Reflect.get(t, k)),
      set: (t, k, v) => {
        if (typeof k === 'string' && WORLD_KEYS.has(k)) { world[k] = v; return true; }
        return Reflect.set(t, k, v);
      },
    });
    visitView = { slot: s, view };
  }
  return visitView.view;
}

/** The world half of the live slot, for the host to send its guests. */
export function worldSnapshot(): Omit<VisitWorld, 'area' | 'pos'> {
  const s = S();
  return {
    encounters: s.encounters, princes: s.princes, monarchs: s.monarchs, quests: s.quests, flags: s.flags,
    unrest: s.unrest, unrestClock: s.unrestClock, hard: s.hard, shelf: s.shelf, chests: s.chests, waystones: s.waystones,
  };
}

export function hasActive(): boolean {
  const data = load();
  return data.activeSlot !== null && !!data.slots[data.activeSlot];
}

// ── Mutators ───────────────────────────────────────────────────────────

export function addCoins(n: number): void { S().coins = Math.max(0, S().coins + n); persist(); }
export function addOrbs(n: number): void { S().orbs = Math.max(0, S().orbs + n); persist(); }
export function addKeys(n: number): void { S().keys = Math.max(0, S().keys + n); persist(); }

export function spendCoins(n: number): boolean {
  if (S().coins < n) return false;
  S().coins -= n;
  persist();
  return true;
}

export function spendOrbs(n: number): boolean {
  if (S().orbs < n) return false;
  S().orbs -= n;
  persist();
  return true;
}

export function count(item: string): number { return S().inv[item] ?? 0; }

export function give(item: string, n = 1): void {
  const s = S();
  s.inv[item] = (s.inv[item] ?? 0) + n;
  persist();
}

/** A rod is owned once, and the first one is put to use. */
export function gainRod(id: string): void {
  const s = S();
  s.inv[id] = 1;
  s.rod ??= id;
  persist();
}

export function take(item: string, n = 1): boolean {
  const s = S();
  if ((s.inv[item] ?? 0) < n) return false;
  s.inv[item] -= n;
  if (s.inv[item] <= 0) {
    delete s.inv[item];
    if (s.rod === item) s.rod = null;
  }
  persist();
  return true;
}

/** Holds a fish by id, or any bottle of a potion as `potion-<id>`: what quests ask for. */
const bottlesOf = (id: string): string[] => Object.keys(bag()).filter((k) => { const b = parseBottle(k); return !!b && b.parts.length === 1 && !b.isle && b.parts[0] === id; })
  .sort((a, b) => 'lbgx'.indexOf(a.slice(-1)) - 'lbgx'.indexOf(b.slice(-1)));
export function holding(want: string): number {
  if (want.startsWith('good:')) return matCount(want.slice(5));
  if (!want.startsWith('potion-')) return count(want);
  return bottlesOf(want.slice(7)).reduce((n, k) => n + bag()[k], 0);
}
/** Hand some over, the smallest bottles first. */
export function handOver(want: string, n: number): boolean {
  if (holding(want) < n) return false;
  if (want.startsWith('good:')) { addMat(want.slice(5), -n); return true; }
  if (!want.startsWith('potion-')) return take(want, n);
  for (const k of bottlesOf(want.slice(7))) { const m = Math.min(n, bag()[k] ?? 0); if (m > 0) { takePotion(k, m); n -= m; } if (n <= 0) break; }
  return true;
}

// ── Chalices ───────────────────────────────────────────────────────────

export const freeCups = (): number => S().cups.length - S().perma.length;
/** A crown has fallen for the first time in this save. False when it had given its cup already. */
export function giveCup(from: string): boolean {
  const s = S();
  if (s.cups.includes(from)) return false;
  s.cups.push(from);
  persist();
  return true;
}
/** Why this bottle cannot be poured into a Chalice, or null. */
export function cupBlocker(key: string): string | null {
  const u = useOf(key), b = parseBottle(key);
  if (freeCups() < 1) return 'Every Chalice you own is full.';
  if (!b || (u !== 'fight' && u !== 'timed')) return 'Only potions that wear off can go in a Chalice.';
  const parts = b.parts.join('+');
  if (parts !== 'gamble' && S().perma.some((d) => !d.gamble && d.parts.join('+') === parts)) return 'That potion is already in a Chalice.';
  return null;
}
/** Pour one in: it works in every campaign fight of this save from now on. */
export function pourCup(key: string, charm?: string): boolean {
  const b = parseBottle(key);
  if (!b || cupBlocker(key) || (b.parts[0] === 'harmony' && !charm) || !takePotion(key)) return false;
  const gamble = b.parts[0] === 'gamble';
  S().perma.push({ parts: gamble ? rollGamble() : b.parts, ...(b.size === 'x' ? { x: true } : {}), left: 1, ...(gamble ? { gamble } : {}), ...(charm ? { charm } : {}) });
  persist();
  return true;
}
/** Tip one out. The potion is lost; the cup is free again. */
export function emptyCup(i: number): void { S().perma.splice(i, 1); persist(); }

export const isWeak = (id: string): boolean => S().weak.includes(id);
export function weaken(id: string): void { if (!isWeak(id)) { S().weak.push(id); persist(); } }
/** The fight is starting. True when they had been weakened for it. */
export function spendWeak(id: string): boolean {
  if (!isWeak(id)) return false;
  S().weak = S().weak.filter((x) => x !== id);
  persist();
  return true;
}

export function setFlag(f: string): void {
  const s = S();
  if (!s.flags.includes(f)) { s.flags.push(f); persist(); }
}

export function hasFlag(f: string): boolean { return S().flags.includes(f); }

export function markEncounter(id: string): void {
  const s = S();
  if (!s.encounters.includes(id)) { s.encounters.push(id); persist(); }
}

export function markPrince(id: string): void {
  const s = S();
  if (!s.princes.includes(id)) { s.princes.push(id); persist(); }
}

export function markMonarch(id: string): void {
  const s = S();
  if (!s.monarchs.includes(id)) { s.monarchs.push(id); persist(); }
}

/**
 * Step into the Fall (`true`) or wake from it (`false`): the progress lists and world flags trade places
 * with the shelf, so every `Cond` in the game — dialogue, gates, exits, the Shroud — reads the world you
 * are now in without knowing there are two. Coins, keys, orbs, items, genes, quests, chests and waystones
 * are the player's and do not change.
 */
export function setFall(on: boolean): void {
  const s = S();
  if (s.hard === on) return;
  const mine: WorldProgress = {
    encounters: s.encounters, princes: s.princes, monarchs: s.monarchs, flags: s.flags.filter(isWorldFlag),
    unrest: s.unrest, unrestClock: s.unrestClock,
  };
  const theirs = s.shelf;
  s.encounters = theirs.encounters;
  s.princes = theirs.princes;
  s.monarchs = theirs.monarchs;
  s.flags = [...s.flags.filter((f) => !isWorldFlag(f)), ...theirs.flags];
  s.unrest = theirs.unrest ?? {};
  s.unrestClock = theirs.unrestClock ?? -1;
  s.shelf = mine;
  s.hard = on;
  persist();
}

/** True inside the Fall. */
export const inFall = (): boolean => hasActive() && S().hard;

export function spendKeys(n: number): boolean {
  if (S().keys < n) return false;
  S().keys -= n;
  persist();
  return true;
}

export function setPlace(area: string, pos: Pt): void {
  const s = S();
  s.area = area;
  s.pos = { x: Math.round(pos.x), y: Math.round(pos.y) };
  persist();
}

export function touchWaystone(area: string): boolean {
  const s = S();
  if (s.waystones.includes(area)) return false;
  s.waystones.push(area);
  persist();
  return true;
}

export function geneLevel(element: string, node: string): number {
  return S().genes[element]?.[node] ?? 0;
}

export function setGeneLevel(element: string, node: string, level: number): void {
  const s = S();
  (s.genes[element] ??= {})[node] = level;
  persist();
}

export function logFish(id: string, size: number): void {
  const s = S();
  const e = s.fishLog[id] ?? { count: 0, best: 0 };
  e.count += 1;
  e.best = Math.max(e.best, size);
  s.fishLog[id] = e;
  s.stats.fish += 1;
  persist();
}

// ── Queries ────────────────────────────────────────────────────────────

/**
 * Court membership is supplied by the registry at boot (this file must not import content, or
 * every content file would import itself through it).
 */
let courtEncounters: (court: string) => string[] = () => [];
let islePrinces: (isle: string) => string[] = () => [];
let councilSeats: () => string[] = () => [];

export function bindRegistry(r: {
  courtEncounters: (court: string) => string[];
  islePrinces: (isle: string) => string[];
  councilSeats: () => string[];
}): void {
  courtEncounters = r.courtEncounters;
  islePrinces = r.islePrinces;
  councilSeats = r.councilSeats;
}

/** How many of the Pinnacle's councilors this save has unseated. */
export function seatsWon(): number {
  const won = S().encounters;
  return councilSeats().filter((id) => won.includes(id)).length;
}

export function courtReady(court: string): boolean {
  const ids = courtEncounters(court);
  const won = S().encounters;
  return ids.length > 0 && ids.every((id) => won.includes(id));
}

/**
 * Whether a lock is open: an exit, door, gate, chest, sealed floor. On a cheat save every lock is —
 * the story `Cond`s (dialogue, who is present, what has been freed) still read the real progress through `test`.
 */
export function unlocked(c: Cond | undefined): boolean {
  return isCheatMode() || test(c);
}

export function test(c: Cond | undefined): boolean {
  if (!c) return true;
  if (!hasActive()) return false;
  const s = S();
  if ('prince' in c) return s.princes.includes(c.prince);
  if ('monarch' in c) return s.monarchs.includes(c.monarch);
  if ('encounter' in c) return s.encounters.includes(c.encounter);
  if ('courtReady' in c) return courtReady(c.courtReady);
  if ('questDone' in c) return !!s.quests[c.questDone]?.done;
  if ('quest' in c) {
    const q = s.quests[c.quest];
    if (!q) return false;
    return c.stage === undefined || q.done === true || q.stage >= c.stage;
  }
  if ('flag' in c) return s.flags.includes(c.flag);
  if ('item' in c) return holding(c.item) >= (c.count ?? 1);
  if ('princesOfIsle' in c) return islePrinces(c.princesOfIsle).filter((p) => s.princes.includes(p)).length >= c.count;
  if ('monarchs' in c) return s.monarchs.filter((m) => m !== 'obsidian-king').length >= c.monarchs;
  if ('seats' in c) return seatsWon() >= c.seats;
  if ('fall' in c) return s.hard === c.fall;
  if ('unrest' in c) { const u = s.unrest[c.unrest]; return !!u && (!c.state || u.state === c.state); }
  if ('not' in c) return !test(c.not);
  if ('all' in c) return c.all.every(test);
  if ('any' in c) return c.any.some(test);
  return true;
}

bindPerma(() => (hasActive() ? S().perma : []));
bindCampaignPay({ coins: (n) => { if (hasActive()) addCoins(n); }, orbs: (n) => { if (hasActive()) addOrbs(n); } });
