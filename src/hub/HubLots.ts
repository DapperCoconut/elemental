import { mulberry32 } from '../campaign/town/TownLayout';
import { BOTS, botPurse, botTaste, dealGoods, getBot, HubBot, isBot } from './HubBots';
import type { Listing, Lot } from './HubTypes';
import { worthOf } from './HubWorth';

/**
 * The auction's rules. Whoever keeps the room runs the one lot on the block and tells everybody when it changes; what
 * the regulars will pay is worked out from the lot's id, so a new keeper picks up where the last one left off.
 */

/** How long the first bid is waited for, and how long a bid stands before the hammer. */
const OPEN_MS = 40_000, STAND_MS = 11_000;
/** The hammer has fallen; the block stays as it was for this long. */
const AFTER_MS = 7000;
/** No regular is the first to speak before this. */
const SETTLE_MS = 7000;
export const GOING_ONCE = 6500, GOING_TWICE = 3000;

const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const dice = (s: string): (() => number) => { const r = mulberry32(hash(s)); r(); return r; };
const five = (n: number): number => Math.max(5, Math.round(n / 5) * 5);

export const lotWorth = (l: Lot): number => worthOf(l.it.id, l.it);
export const stepOf = (p: number): number => (p < 100 ? 5 : p < 400 ? 10 : p < 1000 ? 25 : p < 3000 ? 50 : 100);
/** The least that beats what stands. */
export const nextBid = (l: Lot): number => (l.b ? l.p + stepOf(l.p) : l.it.price);

type Mood = 'war' | 'cool' | 'usual';
/** Three lots in ten set two of them against each other; about one in seven hardly anybody wants. A crowd called over helps both. */
export function moodOf(l: Lot): Mood {
  const u = dice(`${l.id}mood`)();
  return u < (l.hot ? 0.42 : 0.3) ? 'war' : u > (l.hot ? 0.95 : 0.86) ? 'cool' : 'usual';
}

/** The regulars standing round the block for this one, keenest first. */
export function crowdOf(l: Lot): HubBot[] {
  const r = dice(`${l.id}crowd`), all = BOTS.filter((b) => b.job === 'regular').map((b) => ({ b, k: r() })).filter((x) => x.b.id !== l.by).sort((x, y) => x.k - y.k);
  return all.slice(0, (moodOf(l) === 'cool' ? 3 : 5) + (l.hot ? 2 : 0)).map((x) => x.b);
}

/** The most this one will pay. */
export function limitOf(b: HubBot, l: Lot, now: number): number {
  const i = crowdOf(l).indexOf(b), mood = moodOf(l), u = dice(l.id + b.id)();
  if (i < 0) return 0;
  const k = mood === 'cool' ? 0.3 + u * 0.35 : mood === 'war' && i < 2 ? 1.12 + u * 0.5 : i === 0 ? 0.88 + u * 0.32 : 0.5 + u * 0.48;
  return Math.min(botPurse(b, now), five(lotWorth(l) * k * botTaste(b, l.it.id, now)));
}

export function newLot(by: string, n: string, it: Listing, now: number): Lot {
  return { id: Math.random().toString(36).slice(2, 12), by, n, it, b: '', bn: '', p: 0, c: 0, hot: 0, at: now, nx: now + SETTLE_MS + Math.random() * 5000, ends: now + OPEN_MS, end: '' };
}

/** One of the regulars puts something up, for a good deal less than it is worth. */
export function botLot(now: number): Lot {
  const sellers = BOTS.filter((b) => b.job === 'regular'), b = sellers[Math.floor(Math.random() * sellers.length)], g = dealGoods(Math.random, new Set(), 0.08, 0.1);
  const worth = worthOf(g.id, g);
  return newLot(b.id, b.name, { ...g, price: five(worth * (0.3 + Math.random() * 0.35)) }, now);
}

/** Take a bid. The caller has checked who it is from. */
export function placeBid(l: Lot, uid: string, name: string, price: number, now: number): boolean {
  if (l.end || uid === l.by || uid === l.b || now >= l.ends || price < nextBid(l)) return false;
  l.b = uid; l.bn = name; l.p = price; l.c++;
  l.ends = Math.max(l.ends, now + STAND_MS);
  // Whoever wants it has to think again.
  l.nx = now + thinking(l);
  return true;
}

function thinking(l: Lot): number {
  const heated = moodOf(l) === 'war' && l.p > lotWorth(l) * 0.55;
  if (heated) return 900 + Math.random() * 1700;
  // Now and then somebody waits for the hammer to come up.
  return Math.random() < 0.14 ? STAND_MS - 1800 : 2200 + Math.random() * 3600;
}

function regularsBid(l: Lot, now: number): boolean {
  const need = nextBid(l), worth = lotWorth(l), crowd = crowdOf(l), keen = crowd.filter((b) => b.id !== l.b && limitOf(b, l, now) >= need);
  if (!keen.length) { l.nx = now + 3000; return false; }
  const rivals = moodOf(l) === 'war' ? keen.filter((b) => crowd.indexOf(b) < 2) : [];
  const from = rivals.length && Math.random() < 0.75 ? rivals : keen, b = from[Math.floor(Math.random() * from.length)];
  // Nobody creeps up from nothing in fives.
  const jump = l.b && need < worth * 0.55 ? worth * Math.random() * 0.14 : l.b && Math.random() < 0.3 ? stepOf(need) : 0;
  return placeBid(l, b.id, b.name, Math.min(limitOf(b, l, now), Math.max(need, l.b ? five(need + jump) : need)), now);
}

/** Move the lot along. `here`: is this player still in the Hub? */
export function runLot(l: Lot, now: number, here: (uid: string) => boolean): 'same' | 'changed' | 'over' {
  if (l.end) return now > l.ends + AFTER_MS || now < l.ends - 5000 ? 'over' : 'same';
  if (!isBot(l.by) && !here(l.by)) return 'over';
  // A lot taken over from a keeper whose clock ran ahead of ours.
  if (l.ends > now + OPEN_MS + 2000) { l.ends = now + STAND_MS * 2; l.nx = now + 3000; return 'changed'; }
  if (l.b && !isBot(l.b) && !here(l.b)) { l.b = ''; l.bn = ''; l.p = 0; l.c = 0; l.ends = now + STAND_MS * 2; l.nx = now + 3000; return 'changed'; }
  if (now >= l.ends) { l.end = l.b ? 'sold' : 'none'; l.ends = now; return 'changed'; }
  return now >= l.nx && regularsBid(l, now) ? 'changed' : 'same';
}

/** Call more of them over to a lot that is up. */
export function heatLot(l: Lot, now: number): boolean {
  if (l.hot || l.end) return false;
  l.hot = 1;
  l.nx = Math.min(l.nx, now + 4000);
  l.ends = Math.max(l.ends, now + STAND_MS);
  return true;
}

/** The quiet between one of the regulars' lots and the next, for anybody else to use the block. */
export const lotGap = (first: boolean): number => (first ? 15_000 + Math.random() * 20_000 : 70_000 + Math.random() * 80_000);

export const lotSeller = (l: Lot): string => getBot(l.by)?.name ?? l.n;
