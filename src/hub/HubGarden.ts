import { isCheatMode, saveKey } from '../data/Cheats';
import * as PlayerData from '../data/PlayerData';
import { CRATES, payPrize } from '../potions/Crates';
import { bottleKey, bottleName, COMMON, GROW_HOURS, PotionSize, X_GROW_HOURS } from '../potions/PotionDefs';
import { CrateId, earned, giveCrate, givePotion } from '../potions/PotionSave';
import { note } from '../quests/Quests';
import { gain } from '../skills/Skills';
import { harvestXp } from '../skills/gardening/HarvestXp';

/**
 * The Hub's garden: seeds bought for shards, planted in your own beds, ripe some hours later whether or not the game is
 * running. A bed only remembers when it was planted. What a plant will bear is settled as it goes in, so the ripe plant
 * can be drawn holding it. Bees and Golden Seeds are luck; event seeds are sold for two weeks a year.
 */

export type SeedId = 'shard' | 'nucleus' | 'crate' | 'potion' | 'golden' | 'dark' | 'jolly';
/** Fourteen days from the first of them, every year, by the player's own calendar. `month` counts from 0. */
interface Season { name: string; month: number; day: number }
export interface SeedDef {
  id: SeedId; name: string; color: number; price: number; ms: number; text: string;
  /** Sold only while this is on. It can be planted, sold and traded at any time. */
  season?: Season;
  /** What an event plant always gives, and what it bears besides. */
  element?: string; elementName?: string; brews?: string[];
}

const HOUR = 3_600_000, DAY = 24 * HOUR;
/** How long the gardener sells an event seed. */
export const SEASON_DAYS = 14;
export const SEEDS: readonly SeedDef[] = [
  { id: 'shard', name: 'Shard Seed', color: 0xffc44d, price: 20, ms: 2 * HOUR, text: 'Bears 32 to 48 shards.' },
  { id: 'potion', name: 'Potion Seed', color: 0x43c463, price: 30, ms: 4 * HOUR, text: 'Bears a potion of any size, now and then an X.' },
  { id: 'nucleus', name: 'Nucleus Seed', color: 0xb07cff, price: 65, ms: 6 * HOUR, text: 'Bears one nucleus.' },
  { id: 'crate', name: 'Crate Seed', color: 0xd89a5a, price: 80, ms: 8 * HOUR, text: 'Bears a Treasure or an Item Crate, Common to Legend.' },
  // Never sold, except to a cheat save. The price is what it is worth on a stall.
  { id: 'golden', name: 'Golden Seed', color: 0xffe14a, price: 1500, ms: 7 * DAY, text: 'Always bears great loot, and gives the seed back.' },
  { id: 'dark', name: 'Dark Seed', color: 0x8a4ad8, price: 600, ms: DAY, text: 'Bears the Harvest element and Halloween potions.', season: { name: 'Halloween', month: 9, day: 18 }, element: 'harvest', elementName: 'Harvest', brews: ['pumpkin', 'witch'] },
  { id: 'jolly', name: 'Jolly Seed', color: 0x3fc46a, price: 600, ms: DAY, text: 'A Christmas tree with Festivity and Christmas potions.', season: { name: 'Christmas', month: 11, day: 18 }, element: 'joviality', elementName: 'Festivity', brews: ['cocoa', 'frost'] },
];
export const getSeed = (id: string): SeedDef | undefined => SEEDS.find((s) => s.id === id);

/** Any plant but a golden one can leave a Golden Seed behind. */
export const GOLDEN_CHANCE = 0.01;
/** Bees find a plant: it bears twice over, and may hold a Wax Shard. */
export const pollenChance = (id: SeedId): number => (id === 'golden' ? 0.2 : 0.04);
export const WAX_CHANCE = 0.25;
/** An event plant's second gift to somebody who already has its element. */
const INSTEAD: CrateId = 'treasure-epic';

/** Whole days an event seed is still sold for, or 0 when it is not. */
export function seasonDays(s: SeedDef, now = Date.now()): number {
  if (!s.season) return 0;
  const { month, day } = s.season, y = new Date(now).getFullYear();
  const from = new Date(y, month, day).getTime(), to = new Date(y, month, day + SEASON_DAYS).getTime();
  return now >= from && now < to ? Math.ceil((to - now) / DAY) : 0;
}
/** Does the gardener have it today? Cheat saves can always buy everything. */
export const onSale = (s: SeedDef): boolean => isCheatMode() || (s.season ? seasonDays(s) > 0 : s.id !== 'golden');
export function seedText(s: SeedDef): string {
  return s.element && PlayerData.isElementUnlocked(s.element) ? `Bears ${s.season!.name} potions and, as you have ${s.elementName}, an Epic Treasure Crate.` : s.text;
}
/** What the market recommends. Below the gardener's price while they sell it, so nobody can live off reselling seeds. */
export const seedWorth = (s: SeedDef): number => (s.id !== 'golden' && onSale(s) ? s.price * 0.7 : s.price);

export const START_BEDS = 4;
/** What the gardener asks to clear the fifth bed, the sixth, and so on. */
export const BED_PRICES: readonly number[] = [100, 175, 275, 400, 550, 725, 925, 1150];
export const MAX_BEDS = START_BEDS + BED_PRICES.length;

/**
 * `got`: what it bears, a space between each: a number of shards, `nucleus`, `divine`, `el:<element>`, a crate's id or a
 * bottle's key. Empty is a nucleus. `bonus`: the same again, for a pollinated plant.
 */
interface Planted { seed: SeedId; at: number; got: string; bonus?: string }
interface GardenRecord { v: 1; open: number; seeds: Partial<Record<SeedId, number>>; beds: (Planted | null)[] }

let cache: GardenRecord | null = null;
let cacheKey = '';

function load(): GardenRecord {
  const k = saveKey('elemental_garden');
  if (cache && cacheKey === k) return cache;
  let was: Partial<GardenRecord> | null = null;
  try { was = JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { /* corrupted: start fresh */ }
  cache = { v: 1, open: START_BEDS, seeds: {}, beds: [], ...was };
  cache.beds = Array.from({ length: MAX_BEDS }, (_, i) => { const b = cache!.beds[i]; return b && getSeed(b.seed) ? b : null; });
  cacheKey = k;
  return cache;
}
function persist(): void {
  try { localStorage.setItem(cacheKey, JSON.stringify(cache)); } catch { /* storage full */ }
}

// ── Reading ────────────────────────────────────────────────────────────

/** Cheat saves do not wait hours: a minute there is an hour here, and ten minutes is the longest. */
export const growMs = (s: SeedDef): number => (isCheatMode() ? Math.min(s.ms / 60, HOUR / 6) : s.ms);
export const bedsOpen = (): number => load().open;
export const seedCount = (id: SeedId): number => load().seeds[id] ?? 0;
/** The price of the next bed, or null when every one is clear. */
export const nextBedPrice = (): number | null => BED_PRICES[load().open - START_BEDS] ?? null;

export interface Bed { seed: SeedDef; got: string; left: number; /** 0 to 1; 1 is ripe. */ k: number; /** Pollinated. */ bees: boolean }
/** What is growing in bed `i`, or null for bare soil. */
export function bedAt(i: number, now = Date.now()): Bed | null {
  const b = load().beds[i];
  if (!b) return null;
  // The computer's clock was put back: start counting from now, or the plant would stand still until it caught up.
  if (b.at > now) { b.at = now; persist(); }
  const seed = getSeed(b.seed)!, ms = growMs(seed), left = Math.max(0, b.at + ms - now);
  return { seed, got: b.got, left, k: 1 - left / ms, bees: b.bonus !== undefined };
}
/** Something is in the ground. */
export const hasPlanted = (): boolean => load().beds.some((b) => !!b);
export const ripeCount = (): number => load().beds.filter((_, i) => bedAt(i)?.left === 0).length;

export function timeText(ms: number): string {
  const min = Math.ceil(ms / 60_000), h = Math.floor(min / 60);
  if (h >= 48) return `${Math.floor(h / 24)} days${h % 24 ? ` ${h % 24} h` : ''}`;
  return ms < 60_000 ? 'under a minute' : h ? `${h} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`;
}

// ── Doing ──────────────────────────────────────────────────────────────

export function buySeed(id: SeedId): boolean {
  const s = getSeed(id);
  if (!s || !onSale(s) || !PlayerData.spendShards(s.price)) return false;
  giveSeed(id);
  return true;
}
export function giveSeed(id: SeedId): void { load().seeds[id] = seedCount(id) + 1; persist(); }
export function takeSeed(id: SeedId): boolean {
  if (seedCount(id) < 1) return false;
  load().seeds[id] = seedCount(id) - 1;
  persist();
  return true;
}

export function buyBed(): boolean {
  const cost = nextBedPrice();
  if (cost === null || !PlayerData.spendShards(cost)) return false;
  load().open++;
  persist();
  note({ on: 'bed' });
  return true;
}

type Rng = () => number;
function weigh<K extends string>(rng: Rng, w: [K, number][]): K {
  let r = rng() * w.reduce((n, [, x]) => n + x, 0);
  for (const [k, n] of w) { r -= n; if (r < 0) return k; }
  return w[0][0];
}

export function rollYield(id: SeedId, rng: Rng = Math.random): string {
  if (id === 'shard') return String(32 + Math.floor(rng() * 17));
  if (id === 'crate') return `${rng() < 0.5 ? 'treasure' : 'item'}-${weigh(rng, [['common', 30], ['rare', 45], ['epic', 20], ['legend', 5]])}`;
  if (id === 'potion') {
    const odd = ['burning', 'brawler', 'charge', 'gamble', 'angler', 'mining', 'economy', 'progression'];
    const from = rng() < 0.4 ? odd : COMMON;
    return bottleKey([from[Math.floor(rng() * from.length)]], weigh<PotionSize>(rng, [['b', 50], ['l', 25], ['g', 20], ['x', 5]]));
  }
  if (id === 'golden') return `${weigh(rng, [['treasure-legend', 45], ['item-legend', 35], ['divine divine', 20]])} ${250 + Math.floor(rng() * 151)}`;
  const s = getSeed(id);
  if (s?.element) {
    // One of each of the season's potions, and one more of either.
    const all = [...s.brews!, s.brews![Math.floor(rng() * s.brews!.length)]];
    return [`el:${s.element}`, ...all.map((b) => bottleKey([b], weigh<PotionSize>(rng, [['l', 20], ['b', 45], ['g', 28], ['x', 7]])))].join(' ');
  }
  return 'nucleus';
}

export function plant(i: number, id: SeedId, rng: Rng = Math.random): boolean {
  const r = load();
  if (i < 0 || i >= r.open || r.beds[i] || !takeSeed(id)) return false;
  r.beds[i] = { seed: id, at: Date.now(), got: rollYield(id, rng) };
  if (rng() < pollenChance(id)) r.beds[i]!.bonus = rollBonus(id, rng);
  persist();
  note({ on: 'plant', seed: id });
  return true;
}

/** What the bees add. An element is given once; everything else comes twice. */
const rollBonus = (id: SeedId, rng: Rng): string => rollYield(id, rng).split(' ').filter((t) => !t.startsWith('el:')).join(' ');

// ── Splashing ──────────────────────────────────────────────────────────

/** A Splash Growth on these beds: how many it did anything for. Cheat saves count in minutes, so there it skips the same share of a plant. */
export function hasten(beds: readonly number[], x = false): number {
  let n = 0;
  for (const i of beds) {
    const b = bedAt(i);
    if (!b || !b.left) continue;
    load().beds[i]!.at -= (x ? X_GROW_HOURS : GROW_HOURS) * HOUR * (growMs(b.seed) / b.seed.ms);
    n++;
  }
  if (n) { persist(); for (let k = 0; k < n; k++) note({ on: 'hasten' }); }
  return n;
}
/** A Splash Pollination on this bed. False when the bees have been, or it is ripe already. */
export function pollinate(i: number, rng: Rng = Math.random): boolean {
  const b = bedAt(i);
  if (!b || !b.left || b.bees) return false;
  load().beds[i]!.bonus = rollBonus(b.seed.id, rng);
  persist();
  return true;
}

export interface Picked { /** Everything it bore, in words. */ got: string; /** An element that is new to you. */ element: string | null; golden: boolean; wax: boolean }

/** Pays for everything in a `got`. */
function pay(tokens: string[]): Pick<Picked, 'got' | 'element'> {
  const tally = new Map<string, number>(), add = (k: string, n = 1): void => { tally.set(k, (tally.get(k) ?? 0) + n); };
  let element: string | null = null;
  for (const t of tokens) {
    if (/^\d+$/.test(t)) add('shards', Number(t));
    else if (!t.startsWith('el:')) add(t || 'nucleus');
    else if (PlayerData.isElementUnlocked(t.slice(3))) add(INSTEAD);
    else { element = t.slice(3); payPrize({ kind: 'element', id: element }); }
  }
  const words: string[] = [];
  for (const [k, n] of tally) {
    const say = (name: string): void => { words.push(n > 1 ? `${n} × ${name}` : `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`); };
    if (k === 'shards') { const m = earned(n); payPrize({ kind: 'shards', n: m }); words.push(`${m} shards`); }
    else if (k === 'nucleus') { payPrize({ kind: 'nuclei', n }); words.push(n > 1 ? `${n} nuclei` : 'a nucleus'); }
    else if (k === 'divine') { payPrize({ kind: 'divine', n }); words.push(n > 1 ? `${n} Divine Nuclei` : 'a Divine Nucleus'); }
    else if (k in CRATES) { giveCrate(k as CrateId, n); say(CRATES[k as CrateId].name); }
    else { givePotion(k, n); say(bottleName(k)); }
  }
  return { got: words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0] ?? '', element };
}

/** Picks a ripe plant and pays for it, or null if it was not ready. */
export function harvest(i: number, rng: Rng = Math.random): Picked | null {
  const b = bedAt(i), r = load(), was = r.beds[i];
  if (!b || !was || b.left > 0) return null;
  r.beds[i] = null;
  persist();
  const id = b.seed.id, out = pay([...was.got.split(' '), ...(was.bonus ? was.bonus.split(' ') : [])]);
  const golden = id === 'golden' || rng() < GOLDEN_CHANCE, wax = b.bees && rng() < WAX_CHANCE;
  if (golden) giveSeed('golden');
  if (wax) PlayerData.addElementShard('wax');
  note({ on: 'grow', seed: id, bees: b.bees });
  gain('gardening', harvestXp(b.seed.ms));
  return { ...out, golden, wax };
}
