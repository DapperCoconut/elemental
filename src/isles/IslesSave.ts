import { saveKey, isCheatMode } from '../data/Cheats';
import type { Cond, Pt } from './IslesTypes';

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
  /** itemId → count. Artifacts, relics and rods are owned at 1. */
  inv: Record<string, number>;
  /** Worn items, at most `MAX_ITEMS`. A shop item is used up by the fight it wins; a relic never is. */
  items: string[];
  /** Set once a save from before items were used up has had its shop items turned into a stack. */
  itemsV2?: boolean;
  artifact: string | null;
  /** Eaten before the next fight; consumed by it. */
  meal: string | null;
  rod: string | null;
  fishLog: Record<string, { count: number; best: number }>;
  /** element → node → level. Mastery is stored as `<node>*` = 1. */
  genes: Record<string, Record<string, number>>;
  boat: { owned: string | null; upgrades: Record<string, number>; ubers: string[]; uber: string | null };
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

export const MAX_ITEMS = 3;
export const SLOT_COUNT = 3;
/** How many of a shop item an old save gets for each one it had bought for good. */
const OLD_ITEM_STACK = 3;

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
  return data;
}

/** Fill any field an older save is missing, so content can add fields freely. */
function normalise(s: IslesSlot): IslesSlot {
  const d = freshSlot(s.name ?? 'Wanderer', s.element ?? 'fire');
  const out: IslesSlot = {
    ...d, ...s,
    boat: { ...d.boat, ...(s.boat ?? {}) },
    stats: { ...d.stats, ...(s.stats ?? {}) },
    shelf: { ...d.shelf, ...(s.shelf ?? {}) },
  };
  // Items used to be called charms, and were bought for good. Now a win uses them up, so each becomes a stack.
  if (!s.itemsV2) {
    const old = (s as unknown as { charms?: string[] }).charms;
    out.items = [...(s.items ?? old ?? [])];
    delete (out as unknown as { charms?: string[] }).charms;
    out.inv = { ...out.inv };
    for (const [id, n] of Object.entries(out.inv)) if (n > 0 && isUsedUp(id)) out.inv[id] = n * OLD_ITEM_STACK;
    out.itemsV2 = true;
  }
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
    quests: {}, flags: [], inv: {}, items: [], itemsV2: true, artifact: null, meal: null, rod: null,
    fishLog: {}, genes: {},
    boat: { owned: null, upgrades: {}, ubers: [], uber: null },
    wastesBest: 0, waystones: ['emberport'], chests: [], hard: false,
    shelf: { encounters: [], princes: [], monarchs: [], flags: [] },
    stats: { wins: 0, losses: 0, fish: 0, voyages: 0, sunk: 0, quelled: 0, reclaimed: 0 },
    unrest: {}, unrestClock: -1,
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

export function take(item: string, n = 1): boolean {
  const s = S();
  if ((s.inv[item] ?? 0) < n) return false;
  s.inv[item] -= n;
  if (s.inv[item] <= 0) {
    delete s.inv[item];
    s.items = s.items.filter((c) => c !== item);
    if (s.artifact === item) s.artifact = null;
    if (s.meal === item) s.meal = null;
  }
  persist();
  return true;
}

/** A fight was won: one of each worn shop item is spent. Returns the ids used, for the result card. */
export function useUpItems(): string[] {
  const used = S().items.filter((id) => isUsedUp(id) && count(id) > 0);
  for (const id of used) take(id, 1);
  return used;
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
/** True for an item a winning fight uses up (a shop item, honest or dark — never a relic). */
let isUsedUp: (item: string) => boolean = () => false;

export function bindRegistry(r: {
  courtEncounters: (court: string) => string[];
  islePrinces: (isle: string) => string[];
  councilSeats: () => string[];
  isUsedUp: (item: string) => boolean;
}): void {
  isUsedUp = r.isUsedUp;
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
  if ('item' in c) return (s.inv[c.item] ?? 0) >= (c.count ?? 1);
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
