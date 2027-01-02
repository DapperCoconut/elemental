import { saveKey } from '../data/Cheats';
import { findElementDef } from '../data/ElementRoster';
import { PER_TEAM, potionOf, type PotionId } from './Goods';

/**
 * One climb of Mount Kiri: the five who are climbing, what they have picked up and how far they have got. It is kept in
 * the browser, so a climb can be left at any point and taken up again from the last shrine.
 */
export interface Member { id: string; /** Share of full health left; 0 is fallen. */ hp: number; /** Ultimate charge, in the arena's own points. */ ult: number }

interface Record_ {
  v: 1;
  team: Member[];
  /** Who is out in front, as an index into `team`. */
  lead: number;
  bag: PotionId[];
  /** The last shrine prayed at; 0 is the foot of the mountain. */
  shrine: number;
  /** Chests opened and foes beaten, by their ids on the map. */
  done: string[];
  /** Splice has been beaten on the small screen, and has cut it open. */
  cut: boolean;
  /** How many times he has been beaten for good. */
  wins: number;
  /** Words that are only worth hearing once. */
  seen: string[];
}

const fresh = (): Record_ => ({ v: 1, team: [], lead: 0, bag: [], shrine: 0, done: [], cut: false, wins: 0, seen: [] });
let cache: Record_ | null = null, cacheKey = '';

export function run(): Record_ {
  const k = saveKey('elemental_mountain');
  if (cache && cacheKey === k) return cache;
  cacheKey = k;
  try { cache = { ...fresh(), ...(JSON.parse(localStorage.getItem(k) ?? 'null') as Partial<Record_> | null) }; } catch { cache = fresh(); }
  // Somebody taken out of the game, or a save half written, is a climb that cannot go on.
  if (cache.team.length !== PER_TEAM || cache.team.some((m) => !findElementDef(m.id))) Object.assign(cache, { ...fresh(), wins: cache.wins, seen: cache.seen });
  cache.bag = cache.bag.filter((p) => !!potionOf(p));
  return cache;
}
export function persist(): void { try { localStorage.setItem(cacheKey, JSON.stringify(run())); } catch { /* storage full */ } }

export const climbing = (): boolean => run().team.length === PER_TEAM;
export function begin(ids: string[]): void {
  const was = run();
  cache = { ...fresh(), wins: was.wins, seen: was.seen, team: ids.map((id) => ({ id, hp: 1, ult: 0 })) };
  persist();
}
/** Give the climb up, or finish it. What has been won stays. */
export function endClimb(won: boolean): void { const was = run(); cache = { ...fresh(), wins: was.wins + (won ? 1 : 0), seen: was.seen }; persist(); }

export const lead = (): Member => run().team[run().lead];
export const standing = (): Member[] => run().team.filter((m) => m.hp > 0);
export function setLead(id: string): void { const r = run(), i = r.team.findIndex((m) => m.id === id); if (i >= 0) { r.lead = i; persist(); } }
/** The next one still standing walks in front. False when nobody is. */
export function nextUp(): boolean { const r = run(); if (lead().hp > 0) return true; const i = r.team.findIndex((m) => m.hp > 0); if (i < 0) return false; r.lead = i; persist(); return true; }
export function restTeam(): void { for (const m of run().team) m.hp = 1; persist(); }

export const isDone = (id: string): boolean => run().done.includes(id);
export function markDone(id: string): void { if (!isDone(id)) { run().done.push(id); persist(); } }
/** True the first time it is asked about `id`. */
export function firstTime(id: string): boolean { const r = run(); if (r.seen.includes(id)) return false; r.seen.push(id); persist(); return true; }
export function takePotion(id: PotionId): boolean { const r = run(), i = r.bag.indexOf(id); if (i < 0) return false; r.bag.splice(i, 1); persist(); return true; }
export function givePotion(id: PotionId): void { run().bag.push(id); persist(); }
