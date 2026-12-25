import { mulberry32 } from '../campaign/town/TownLayout';
import { CHARMS } from '../data/charms/CharmDefs';
import { rollEncounter, type EncounterFoe } from '../data/Encounters';
import { rankedBotRoster } from '../data/RankedData';
import { FISH } from '../isles/content/stores';
import { bottleKey, COMMON, getPotion, ISLE_POTION, PotionSize, TIMED } from '../potions/PotionDefs';
import type { CrateId } from '../potions/PotionSave';
import { goodsKind, MINE_SHARDS, potionId, seedId, shardId } from './HubGoods';
import { BOT_PLOTS, HAUNTS, PLOT_AT, Pt } from './HubMap';
import { floorGems, GEMS, standing } from './HubMine';
import { purseShift } from './HubSave';
import { type GemState, type HubCard, type HubPos, type Listing, MAX_LISTINGS } from './HubTypes';
import { worthOf } from './HubWorth';

/**
 * The regulars. Everything a bot is and does is worked out from the clock, so every machine in a Hub sees the same
 * bots in the same places selling the same things, with nothing about them sent over the wire.
 */

/** A `regular` has no post: they stroll about, bid at the auction, and come when called. */
export type BotJob = 'trader' | 'fighter' | 'miner' | 'regular';
export interface HubBot {
  id: string;
  name: string;
  job: BotJob;
  /** What it fights at when challenged, 1–5. */
  level: number;
  plot?: number;
  color?: number;
  /** Things it says now and then. */
  lines: string[];
}

export const BOTS: readonly HubBot[] = [
  { id: 'bot-marlo', name: 'Marlo', job: 'trader', level: 2, plot: BOT_PLOTS[0], color: 0xf08a3c, lines: ['Charms! Fresh charms!', 'New stock every twenty minutes.', 'Have a look, no charge for looking.'] },
  { id: 'bot-quill', name: 'Quill', job: 'trader', level: 3, plot: BOT_PLOTS[1], color: 0x4a82e0, lines: ['Prices vary. Look about before you buy.', 'Selling something? Take any empty plot.', 'Star signs turn up here sometimes.'] },
  { id: 'bot-bess', name: 'Bess', job: 'trader', level: 2, plot: BOT_PLOTS[2], color: 0x7ecb52, lines: ['One of each, while they last.', 'Everything here works in your crest.'] },
  { id: 'bot-rook', name: 'Rook', job: 'fighter', level: 3, lines: ['Again!', 'Good round.', 'Anyone else want a go?'] },
  { id: 'bot-fenn', name: 'Fenn', job: 'fighter', level: 4, lines: ['Nearly had you.', 'Step onto the sand and challenge me.', 'Good fight.'] },
  { id: 'bot-dig', name: 'Digby', job: 'miner', level: 2, lines: ['This one is nearly through.', 'Everyone who helps gets paid.'] },
  { id: 'bot-opal', name: 'Opal', job: 'miner', level: 3, lines: ['The big one pays best.', 'They grow back, give them a minute.', 'Some of the crystals down there bite.', 'Break the plain rocks too. There are doors under some.'] },
  { id: 'bot-pip', name: 'Pip', job: 'regular', level: 1, lines: ['Is anything on at the auction?', 'Call out what you are doing. Somebody will come.'] },
  { id: 'bot-hale', name: 'Hale', job: 'regular', level: 4, lines: ['Looking for a fight, if you are.', 'I pay fair prices.'] },
  { id: 'bot-juno', name: 'Juno', job: 'regular', level: 3, lines: ['I will have the next star sign that comes up.', 'Never open too high. Nobody bids.'] },
  { id: 'bot-wick', name: 'Wick', job: 'regular', level: 2, lines: ['Two of us wanted the same charm yesterday. It went for double.', 'I collect elemental shards.'] },
  { id: 'bot-tamsin', name: 'Tamsin', job: 'regular', level: 5, lines: ['Swap you something?', 'Traders ask too much some days.'] },
  { id: 'bot-orrin', name: 'Orrin', job: 'regular', level: 3, lines: ['The mine goes quicker with company.', 'Digby says there are doors under the rocks.'] },
  { id: 'bot-sable', name: 'Sable', job: 'regular', level: 4, lines: ['Wait for the hammer, then bid.', 'Something good went cheap this morning.'] },
  { id: 'bot-moss', name: 'Moss', job: 'regular', level: 2, lines: ['The gardener has seeds in.', 'Quiet by the pool today.'] },
  { id: 'bot-ivo', name: 'Ivo', job: 'regular', level: 3, lines: ['I am after fish charms, mostly.', 'Selling? Say so, and I will have a look.'] },
  { id: 'bot-bram', name: 'Bram', job: 'regular', level: 5, lines: ['I have shards to spend.', 'Nobody outbids me twice.'] },
];
export const getBot = (id: string): HubBot | undefined => BOTS.find((b) => b.id === id);
export const isBot = (id: string): boolean => id.startsWith('bot-');

const HOUR = 3_600_000;
export const STOCK_MS = 20 * 60_000;
export const stockSlot = (now: number): number => Math.floor(now / STOCK_MS);

const seedOf = (s: string, n: number): number => { let h = 2166136261 ^ n; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const dice = (s: string, n: number): (() => number) => { const r = mulberry32(seedOf(s, n)); r(); return r; };

// ── Who they are this hour ─────────────────────────────────────────────

const builds = new Map<string, { hour: number; foe: EncounterFoe; card: HubCard }>();

function build(b: HubBot, now: number): { foe: EncounterFoe; card: HubCard } {
  const hour = Math.floor(now / HOUR), had = builds.get(b.id);
  if (had && had.hour === hour) return had;
  const rng = dice(b.id, hour), roster = rankedBotRoster().map((e) => e.id).filter((id) => id !== 'quantum');
  const element = roster[Math.floor(rng() * roster.length)];
  const foe = rollEncounter('', b.level, 0, { element, rng });
  const purse = (lo: number, hi: number): number => Math.round(lo + rng() * (hi - lo));
  const card: HubCard = {
    name: b.name, element, skin: null, mastered: foe.masteryOn, focus: foe.focus,
    rank: ['Bronze II', 'Silver I', 'Gold III', 'Platinum II', 'Diamond I'][b.level - 1],
    shards: b.job === 'regular' ? purse(900 + 200 * b.level, 2400 + 700 * b.level) : purse(120, 900 * b.level), nuclei: purse(0, 3 * b.level), divine: purse(0, b.level - 1), corrupt: purse(0, 160 * b.level), fuel: purse(0, b.level),
    charms: foe.charms.map((c) => ({ id: c.id, asc: c.form === 'greater' ? 2 as const : 1 as const })), potions: [], charmCount: purse(6, 20 * b.level), stall: null,
  };
  const out = { hour, foe, card };
  builds.set(b.id, out);
  return out;
}

/** The fighter you meet when you challenge it, exactly as its card shows it. */
export const botFoe = (b: HubBot, now: number): EncounterFoe => build(b, now).foe;

export function botCard(b: HubBot, now: number): HubCard {
  const card = { ...build(b, now).card, shards: botPurse(b, now) };
  return b.plot === undefined ? card : { ...card, stall: { plot: b.plot, color: b.color!, items: botStock(b, now) } };
}

// ── What they sell ─────────────────────────────────────────────────────

/** Most ask about what a thing is worth; about one in five lets it go cheap, and one in five tries it on. */
function asking(worth: number, rng: () => number): number {
  const u = rng(), k = u < 0.2 ? 0.62 + rng() * 0.27 : u < 0.41 ? 1.14 + rng() * 0.42 : 0.94 + rng() * 0.12;
  return Math.max(5, Math.round((worth * k) / 5) * 5);
}

let stockCache: { slot: number; of: Map<string, Listing[]> } | null = null;

type Rng = () => number;
const pickOf = <X>(a: readonly X[], rng: Rng): X => a[Math.floor(rng() * a.length)];
function weigh<K>(rng: Rng, w: readonly (readonly [K, number])[]): K {
  let r = rng() * w.reduce((n, [, x]) => n + x, 0);
  for (const [k, n] of w) { r -= n; if (r < 0) return k; }
  return w[0][0];
}

/** How much of what they deal in is neither a charm nor an elemental shard. */
const SUNDRY = 0.45;
const ODD_POTIONS = [...Object.values(ISLE_POTION), ...TIMED];
/** Not worth carrying to market under this. */
const DEALT_FISH = FISH.filter((f) => f.sell >= 14);
const DEALT_CRATES: readonly (readonly [CrateId, number])[] = [['item-common', 26], ['item-rare', 24], ['item-epic', 12], ['item-legend', 4], ['treasure-rare', 18], ['treasure-epic', 10], ['treasure-legend', 2], ['vile', 4]];
/**
 * A potion, crate, fish, seed or currency. Left out is whatever is meant to be got one way only: seasonal potions, The Cure, golden and
 * event seeds, Wax, and the isles' own Vile Crates. They will still buy those. Worth must not hang on this machine's calendar.
 */
function sundry(rng: Rng): string {
  switch (weigh(rng, [['potion', 42], ['fish', 18], ['crate', 16], ['seed', 12], ['stuff', 12]] as const)) {
    case 'potion': { const p = pickOf(rng() < 0.45 ? COMMON : ODD_POTIONS, rng), one = getPotion(p)!.oneSize; return potionId(bottleKey([p], weigh<PotionSize>(rng, one ? [['b', 92], ['x', 8]] : [['l', 32], ['b', 40], ['g', 21], ['x', 7]]))); }
    case 'fish': return `fish:${pickOf(DEALT_FISH, rng).id}`;
    case 'crate': return `crate:${weigh(rng, DEALT_CRATES)}`;
    case 'seed': return seedId(pickOf(['shard', 'potion', 'nucleus', 'crate'] as const, rng));
    default: return `stuff:${weigh(rng, [['nucleus', 50], ['corrupt', 28], ['fuel', 16], ['divine', 6]] as const)}`;
  }
}

/** One thing off the pile that nobody else has: `shards` of the time an elemental shard, `stars` of the rest a star sign. */
export function dealGoods(rng: () => number, taken: Set<string>, shards: number, stars: number): Listing {
  for (;;) {
    if (rng() < SUNDRY) {
      const id = sundry(rng);
      if (!taken.has(id)) { taken.add(id); return { kind: goodsKind(id), id, price: 0, xp: 0, asc: 0 }; }
    }
    if (rng() < shards) {
      const id = shardId(MINE_SHARDS[Math.floor(rng() * MINE_SHARDS.length)]);
      if (!taken.has(id)) { taken.add(id); return { kind: 'shard', id, price: 0, xp: 0, asc: 0 }; }
    }
    const kind = rng() < stars ? 'star' : rng() < 0.18 ? 'fish' : 'court';
    const left = CHARMS.filter((c) => c.source.kind === kind && !taken.has(c.id)), c = left[Math.floor(rng() * left.length)];
    if (c) { taken.add(c.id); return { kind: 'charm', id: c.id, price: 0, xp: 0, asc: rng() < 0.08 ? 1 : 0 }; }
  }
}

/** What each regular has to part with this slot: a trader's is out on the stall, the others carry theirs. */
export function botPack(b: HubBot, now: number): Listing[] {
  const slot = stockSlot(now);
  if (stockCache?.slot !== slot) {
    // Dealt together, so no two of them have the same thing.
    const of = new Map<string, Listing[]>(), taken = new Set<string>();
    for (const t of [...BOTS].sort((x, y) => +(y.plot !== undefined) - +(x.plot !== undefined))) {
      const rng = dice(t.id, slot), items: Listing[] = [], n = t.plot === undefined ? 3 + Math.floor(rng() * 2) : MAX_LISTINGS - Math.floor(rng() * 3);
      while (items.length < n) { const it = dealGoods(rng, taken, t.job === 'miner' ? 0.12 : 0.03, 0.05); items.push({ ...it, price: asking(worthOf(it.id, it), rng) }); }
      of.set(t.id, items);
    }
    stockCache = { slot, of };
  }
  return stockCache.of.get(b.id) ?? [];
}

export const botStock = (b: HubBot, now: number): Listing[] => (b.plot === undefined ? [] : botPack(b, now));

/** How much this one likes a thing, for now: what it thinks it is worth over what it is worth. */
export const botTaste = (b: HubBot, id: string, now: number): number => 0.93 + dice(b.id + id, stockSlot(now))() * 0.14;

/** The shards it has on it, after whatever you two have traded. */
export const botPurse = (b: HubBot, now: number): number => Math.max(0, build(b, now).card.shards + purseShift(b.id, now));

// ── Where they are ─────────────────────────────────────────────────────

const ROUND_MS = 46_000, FIGHT_MS = 36_000;

/** One side of the regulars' endless bout: circling, closing, breaking away; then a rest, and again. */
function sparring(b: HubBot, now: number): HubPos {
  const side = b.id === 'bot-rook' ? 0 : 1;
  const round = Math.floor(now / ROUND_MS), t = now - round * ROUND_MS, rng = dice('bout', round), winner = rng() < 0.5 ? 0 : 1, ph = rng() * 9;
  const s = t / 1000, sign = side ? 1 : -1;
  const live = t < FIGHT_MS;
  const apart = live ? 190 + Math.sin(s * 0.9 + ph) * 90 + Math.sin(s * 2.3) * 30 : 210;
  const x = 480 + sign * apart + (live ? Math.sin(s * 0.55 + ph) * 70 : 0);
  const y = 320 + (live ? Math.sin(s * (side ? 1.35 : 1.6) + side * 2 + ph) * 190 : 0);
  const p = Math.min(1, t / FIGHT_MS), dropped = Math.floor(p * 9) / 9;
  return {
    z: 'ring', x, y, f: side ? Math.PI : 0, m: live,
    d: {
      id: 'bots', s: 0, c: live ? Math.floor((t + side * 480) / 960) : 0,
      hp: side === winner ? 1 - dropped * (0.55 + ph * 0.03) : live ? 1 - dropped * 0.96 : t < FIGHT_MS + 4000 ? 0 : 1,
    },
  };
}

const SHIFT_MS = 34_000, WALK_MS = 3200;
/** The regulars work the first three floors, one at a time. The Elder is not their problem. */
const FLOOR_MS = 240_000;
export const botFloor = (b: HubBot, now: number): number => 1 + (seedOf(b.id, 500 + Math.floor(now / FLOOR_MS)) % 3);
const besideGem = (i: number, side: number): Pt => { const g = GEMS[i]; return { x: g.x + (side ? 1 : -1) * (g.r + 46), y: g.y + 34 }; };

function mining(b: HubBot, now: number, gems: GemState[]): HubPos {
  const side = b.id === 'bot-dig' ? 0 : 1, shift = Math.floor(now / SHIFT_MS), t = now - shift * SHIFT_MS;
  const l = botFloor(b, now), at = (n: number): number => standing(gems, l, seedOf(b.id, n) % floorGems(l).length);
  const g = at(shift), from = at(shift - 1), to = g < 0 ? { x: 480 + (side ? 60 : -60), y: 330 } : besideGem(g, side);
  if (t < WALK_MS && from >= 0 && from !== g) {
    const a = besideGem(from, side), k = t / WALK_MS;
    return { z: 'mine', x: a.x + (to.x - a.x) * k, y: a.y + (to.y - a.y) * k, f: Math.atan2(to.y - a.y, to.x - a.x), m: true, g: -1, l };
  }
  return { z: 'mine', x: to.x + Math.sin(now / 700 + side) * 6, y: to.y, f: g < 0 ? Math.PI / 2 : Math.atan2(GEMS[g].y - to.y, GEMS[g].x - to.x), m: false, g, l };
}

/** Where a regular with nothing on is headed: somewhere new every half minute or so. */
export function strollTo(b: HubBot, now: number): Pt {
  const every = 26_000 + (seedOf(b.id, 1) % 16_000), rng = dice(b.id, 7000 + Math.floor(now / every)), p = HAUNTS[Math.floor(rng() * HAUNTS.length)];
  return { x: p.x + (rng() - 0.5) * 70, y: p.y + (rng() - 0.5) * 36 };
}

export function botPos(b: HubBot, now: number, gems: GemState[]): HubPos {
  if (b.job === 'fighter') return sparring(b, now);
  if (b.job === 'miner') return mining(b, now, gems);
  if (b.job === 'regular') return { z: 'hub', ...strollTo(b, now), f: Math.PI / 2, m: false };
  const p = PLOT_AT[b.plot!];
  // Behind the counter, shuffling along it.
  const k = Math.sin(now / 5200 + b.plot!), v = Math.cos(now / 5200 + b.plot!);
  return { z: 'hub', x: p.x + k * 26, y: p.y - 26, f: Math.abs(v) > 0.5 ? (v > 0 ? 0 : Math.PI) : Math.PI / 2, m: Math.abs(v) > 0.5 };
}

/** What a working miner takes off a gem each second. */
export const BOT_DPS = 5;

/** Somebody says something about every quarter minute; everyone sees the same line. */
export function botLine(now: number): { id: string; text: string; key: number } | null {
  const key = Math.floor(now / 14_000), rng = dice('say', key);
  if (now % 14_000 > 4500 || rng() < 0.35) return null;
  const b = BOTS[Math.floor(rng() * BOTS.length)];
  return { id: b.id, text: b.lines[Math.floor(rng() * b.lines.length)], key };
}
