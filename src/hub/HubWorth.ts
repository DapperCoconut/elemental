import { charmPrice, getCharm } from '../data/charms/CharmDefs';
import type { CharmState } from '../data/charms/CharmSave';
import { SHARD_REWARDS } from '../data/Upgrades';
import { ALL_ISLE_IDS, getCourt } from '../isles/IslesRegistry';
import { seedWorth } from './HubGarden';
import { hasOnlyOne, seedOf, shardOf } from './HubGoods';

/**
 * What everything is worth, in shards: the work of getting one yourself, priced at what a duel of the same difficulty
 * pays. Only ever a recommendation. Players ask what they like, and the regulars' own prices wander round it.
 */

/** A fight for coins costs a walk and a queue as well as the fight. */
const TRIP = 10;
/** Each isle further along the chart has to be reached first, and each tier of court opened. */
const PER_ISLE = 30, PER_TIER = 40;
/** About 13 fish to a charm, and each isle's water holds two: 26 fish for the one you want. */
const FISH = 520;
/** A whole legend won, for one sign out of three. */
const STAR = 2400;
/** One rock in ten hides a dungeon; five timed floors; one shard of five kinds. Wax takes about a hundred plants. */
const SHARD = 800;
/** A point toward a charm's next level: a won Isles fight, shared with whatever else is in the crest. */
const PER_POINT = 28, POINTS_PER_ASCENSION = 8;

const isleReach = (isle: string): number => Math.max(0, ALL_ISLE_IDS.indexOf(isle)) * PER_ISLE;
const tidy = (n: number): number => { const s = n >= 1000 ? 50 : 10; return Math.round(n / s) * s; };

/** A court charm: enough of that court's fights to afford it, and the road to the court. */
function courtWorth(id: string): number {
  const c = getCourt(id);
  if (!c?.encounters.length) return 500;
  const n = c.encounters.length, coins = c.encounters.reduce((a, e) => a + e.coins, 0) / n;
  const pay = c.encounters.reduce((a, e) => a + (SHARD_REWARDS[e.difficulty - 1] ?? 35), 0) / n;
  return (charmPrice(c.tier) / coins) * (pay + TRIP) + isleReach(c.isle) + (c.tier - 1) * PER_TIER;
}

const cache = new Map<string, number>();
function baseWorth(id: string): number {
  const had = cache.get(id);
  if (had !== undefined) return had;
  const el = shardOf(id), src = getCharm(id)?.source;
  const v = el ? SHARD : !src ? 0 : src.kind === 'star' ? STAR : src.kind === 'fish' ? FISH + isleReach(src.isle) : courtWorth(src.court);
  cache.set(id, v);
  return v;
}

/** The recommended price of one of these, as far along as it is. */
export function worthOf(id: string, s: Pick<CharmState, 'xp' | 'asc'>): number {
  // Not kept with the rest: an event seed's worth goes with the calendar.
  const seed = seedOf(id);
  if (seed) return Math.max(5, Math.round(seedWorth(seed) / 5) * 5);
  return tidy(baseWorth(id) + (!hasOnlyOne(id) ? 0 : (s.asc * POINTS_PER_ASCENSION + (s.asc >= 2 ? 0 : Math.min(s.xp, POINTS_PER_ASCENSION))) * PER_POINT));
}

// ── How fast it sells ──────────────────────────────────────────────────

const FAIR_MS = 4 * 60_000, STEEP = 4.4, QUICKEST_MS = 20_000;
/** Past this many times its worth, no regular will ever take it. */
const TOO_MUCH = 2.2;

/** The average wait for one of the regulars to buy it: about 1 minute at 70%, 4 at the going rate, 15 at 130%. */
export function saleMs(price: number, worth: number): number {
  const r = price / Math.max(1, worth);
  return r > TOO_MUCH ? Infinity : Math.max(QUICKEST_MS, FAIR_MS * Math.exp(STEEP * (r - 1)));
}

export function saleText(price: number, worth: number): string {
  const min = saleMs(price, worth) / 60_000;
  return min === Infinity ? 'Nobody here will pay this much' : min < 1.5 ? 'Sells in about a minute' : min < 60 ? `Sells in about ${Math.round(min)} minutes` : `Sells in about ${Math.round(min / 60) === 1 ? 'an hour' : `${Math.round(min / 60)} hours`}`;
}

/** How a price sits against its worth: "12% under", "fair", "40% over". */
export function priceNote(price: number, worth: number): { text: string; side: -1 | 0 | 1 } {
  const p = Math.round((price / Math.max(1, worth) - 1) * 100);
  return Math.abs(p) < 4 ? { text: 'fair', side: 0 } : { text: `${Math.abs(p)}% ${p < 0 ? 'under' : 'over'}`, side: p < 0 ? -1 : 1 };
}
