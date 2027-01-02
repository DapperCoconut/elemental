import { cleanKeys } from '../potions/PotionSave';
import type { NetPartySel } from '../network/NetworkManager';
import type { CharmState } from '../data/charms/CharmSave';
import { getCharm } from '../data/charms/CharmDefs';
import { goodsKind, GoodsKind, hasOnlyOne, isGoods } from './HubGoods';
import { findElementDef } from '../data/ElementRoster';
import { cleanText } from './ChatFilter';
import type { VoidMsg } from '../voidboss/VoidTypes';
import { type BallMsg, SEATS } from '../football/BallTypes';

/**
 * The Hub's shared vocabulary: what a player looks like to everyone else, what goes over the wire, and the
 * checks everything from a stranger's machine passes before it is drawn or acted on.
 */

/** `away`: in a duel. `void`, `ball`: fighting Perfect Void, playing football. */
export type HubZone = 'hub' | 'mine' | 'away' | 'void' | 'ball';

/** A football match as the rest of the Hub sees it, in the arena's own 1200×800. */
export interface MatchView {
  id: string;
  s: number[];
  /** Seconds left. */
  t: number;
  x: number; y: number;
  /** Everybody's x and y by seat, and their elements. */
  p: number[];
  e: string[];
}

export interface HubPos {
  z: HubZone;
  x: number;
  y: number;
  /** Facing, radians. */
  f: number;
  m: boolean;
  /** In the mine: the gem being worked, or -1. */
  g?: number;
  /** In the mine: the floor, 1–4, or `DUNGEON_FLOOR`. */
  l?: number;
  /** Keeping a match of football: how it stands. */
  b?: MatchView;
}

export interface Listing {
  kind: GoodsKind;
  /** A charm's id, or a sort and an id: see `HubGoods`. */
  id: string;
  price: number;
  xp: number;
  asc: 0 | 1 | 2;
}

export interface Stall {
  plot: number;
  color: number;
  items: Listing[];
}

/** What is on the auction block. `it.price` is the opening price. */
export interface Lot {
  id: string;
  /** The seller, a bot's id or a player's, and their name. */
  by: string;
  n: string;
  it: Listing;
  /** Who is ahead ('' until somebody bids), their name, their bid, and how many bids there have been. */
  b: string;
  bn: string;
  p: number;
  c: number;
  /** Its seller called people over. */
  hot: 0 | 1;
  /** Hub time: put up; when a regular next thinks of bidding; when the hammer falls (or fell). */
  at: number;
  nx: number;
  ends: number;
  end: '' | 'sold' | 'none';
}

/** What clicking on somebody shows. */
export interface HubCard {
  name: string;
  element: string;
  skin: string | null;
  mastered: boolean;
  /** The skill cape on their back. */
  cape?: string | null;
  focus: string | null;
  rank: string;
  shards: number;
  nuclei: number;
  divine: number;
  corrupt: number;
  fuel: number;
  /** Set in the crest of the element they are wearing. */
  charms: { id: string; asc: 0 | 1 | 2 }[];
  /** How many of the 150 they own. */
  /** Potions drunk for the next fight, as bottle keys. */
  potions: string[];
  charmCount: number;
  stall: Stall | null;
}

export interface GemState {
  hp: number;
  /** Hub time it grows back at; 0 while it stands. */
  back: number;
  /** Who has worked it, and how much of it they took. */
  by: Record<string, number>;
  /** It is a mimic. Awake once anybody has hurt it. */
  m?: 1;
}

/** Player to player, carried by the host. */
export type HubDirect =
  | { k: 'buy'; tx: string; id: string; price: number }
  | { k: 'deal'; tx: string; id: string; price: number; st: CharmState }
  | { k: 'no'; tx: string; why: string }
  | { k: 'paid'; tx: string; id: string }
  | { k: 'done'; tx: string }
  // Trading face to face (`HubBarter`). `a` and `b` number the sender's side of the table and the other one.
  | { k: 'tr-ask'; id: string }
  | { k: 'tr-yes'; id: string }
  | { k: 'tr-no'; id: string; why: string }
  | { k: 'tr-end'; id: string }
  | { k: 'tr-set'; id: string; v: number; g: Listing[]; s: number }
  | { k: 'tr-ok'; id: string; a: number; b: number }
  | { k: 'tr-go'; tx: string; id: string; a: number; b: number }
  | { k: 'tr-void'; tx: string }
  | { k: 'tr-done'; tx: string }
  | { k: 'tr-fin'; tx: string }
  | { k: 'duel'; id: string }
  | { k: 'duel-yes'; id: string; sel: NetPartySel }
  | { k: 'duel-no'; id: string; why: string }
  | { k: 'duel-go'; id: string; code: string; sel: NetPartySel }
  // Perfect Void (`voidboss/`). Checked by `cleanVoid`.
  | VoidMsg
  // Football (`football/`). Checked by `cleanBall`.
  | BallMsg
  // The Nexus (`Nexus.ts`): the posts I carry, the ones I would like, and them. Checked there.
  | { k: 'nx-has'; ids: string[] }
  | { k: 'nx-want'; ids: string[] }
  | { k: 'nx-post'; p: { c: unknown; at: number }[] };

export type ToHost =
  | { k: 'peek' }
  | { k: 'hi'; uid: string; card: HubCard; pos: HubPos }
  | { k: 'p'; pos: HubPos }
  | { k: 'card'; card: HubCard }
  | { k: 'say'; s: string }
  | { k: 'dig'; g: number; a: number }
  | { k: 'lot'; it: Listing }
  | { k: 'bid'; id: string; p: number }
  | { k: 'heat'; id: string }
  | { k: 'to'; to: string; m: HubDirect };

export type FromHost =
  | { k: 'peeked'; n: number; count: number }
  | { k: 'full' }
  | { k: 'welcome'; now: number; all: { uid: string; card: HubCard; pos: HubPos }[]; gems: GemState[]; lot?: Lot | null }
  | { k: 'all'; now: number; p: [string, HubPos][]; gems?: GemState[] }
  | { k: 'card'; uid: string; card: HubCard }
  | { k: 'lot'; lot: Lot | null }
  | { k: 'bye'; uid: string }
  | { k: 'say'; uid: string; s: string }
  | { k: 'broke'; g: number; pay: string[]; m?: 1 }
  | { k: 'from'; from: string; m: HubDirect };

/** The most a stall can have out at once, a player's or a regular's. */
export const MAX_LISTINGS = 8;
export const MAX_PRICE = 99_999;
export const PLOTS = 12;
export const STALL_COLORS = [0xd84a4a, 0xf08a3c, 0xf0c84a, 0x7ecb52, 0x35a872, 0x36b8c8, 0x4a82e0, 0x7a5ce0, 0xc05ad0, 0xe878a8, 0x8a6a4a, 0xb8bcc8];

// ── Checks ─────────────────────────────────────────────────────────────

const num = (v: unknown, lo: number, hi: number, or = lo): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');
const count = (v: unknown): number => Math.floor(num(v, 0, 1e9));

export function cleanPos(v: unknown): HubPos {
  const p = (v ?? {}) as Partial<HubPos>;
  const out: HubPos = {
    z: p.z === 'mine' || p.z === 'away' || p.z === 'void' || p.z === 'ball' ? p.z : 'hub',
    x: num(p.x, -100, 4000), y: num(p.y, -100, 4000), f: num(p.f, -10, 10, 0), m: !!p.m,
  };
  if (out.z === 'mine') { out.g = Math.round(num(p.g, -1, 63, -1)); out.l = Math.round(num(p.l, 1, 5)); }
  if (out.z === 'ball' && p.b && Array.isArray(p.b.p) && Array.isArray(p.b.s) && Array.isArray(p.b.e)) {
    const { b } = p, ids = b.e;
    out.b = {
      id: str(b.id, 40), s: [0, 1].map((i) => Math.round(num(b.s[i], 0, 99))), t: num(b.t, 0, 3600), x: num(b.x, 0, 1200), y: num(b.y, 0, 800),
      p: Array.from({ length: SEATS * 2 }, (_, i) => num(b.p[i], 0, 1200)), e: Array.from({ length: SEATS }, (_, i) => (typeof ids[i] === 'string' && findElementDef(ids[i]) ? ids[i] : 'fire')),
    };
  }
  return out;
}

export function cleanState(v: unknown): CharmState {
  const s = (v ?? {}) as Partial<CharmState>;
  return { xp: Math.round(num(s.xp, 0, 8)), asc: s.asc === 1 || s.asc === 2 ? s.asc : 0 };
}

export function cleanListings(v: unknown): Listing[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: Listing[] = [];
  for (const raw of v.slice(0, MAX_LISTINGS) as Partial<Listing>[]) {
    if (!raw || typeof raw.id !== 'string' || !isGoods(raw.id) || seen.has(raw.id)) continue;
    seen.add(raw.id);
    out.push({ kind: goodsKind(raw.id), id: raw.id, price: Math.round(num(raw.price, 1, MAX_PRICE)), ...(hasOnlyOne(raw.id) ? cleanState(raw) : { xp: 0, asc: 0 }) });
  }
  return out;
}

export function cleanLot(v: unknown): Lot | null {
  const l = (v ?? null) as Partial<Lot> | null, it = l && cleanListings([l.it])[0];
  if (!l || !it || typeof l.id !== 'string' || typeof l.by !== 'string') return null;
  return {
    id: str(l.id, 16), by: str(l.by, 16), n: cleanText(str(l.n, 14)) || 'Somebody', it, b: str(l.b, 16), bn: cleanText(str(l.bn, 14)), p: Math.round(num(l.p, 0, MAX_PRICE)), c: count(l.c),
    hot: l.hot === 1 ? 1 : 0, at: num(l.at, 0, 1e14), nx: num(l.nx, 0, 1e14), ends: num(l.ends, 0, 1e14), end: l.end === 'sold' || l.end === 'none' ? l.end : '',
  };
}

export function cleanCard(v: unknown): HubCard {
  const c = (v ?? {}) as Partial<HubCard>;
  const st = c.stall;
  return {
    name: cleanText(str(c.name, 14)) || 'Wanderer',
    element: typeof c.element === 'string' && findElementDef(c.element) ? c.element : 'fire',
    skin: c.skin ? str(c.skin, 40) : null,
    mastered: !!c.mastered, cape: typeof c.cape === 'string' && ['mining', 'fishing', 'gardening', 'seafaring', 'crafting', 'master'].includes(c.cape) ? c.cape : null,
    focus: c.focus ? str(c.focus, 40) : null,
    rank: str(c.rank, 24),
    shards: count(c.shards), nuclei: count(c.nuclei), divine: count(c.divine), corrupt: count(c.corrupt), fuel: count(c.fuel),
    charms: Array.isArray(c.charms)
      ? c.charms.slice(0, 12).filter((x) => x && getCharm(x.id)).map((x) => ({ id: x.id, asc: x.asc === 1 || x.asc === 2 ? x.asc : 0 }))
      : [],
    potions: cleanKeys(c.potions),
    charmCount: Math.min(150, count(c.charmCount)),
    stall: st && typeof st === 'object'
      ? { plot: Math.round(num(st.plot, 0, PLOTS - 1)), color: Math.round(num(st.color, 0, 0xffffff)), items: cleanListings(st.items) }
      : null,
  };
}
