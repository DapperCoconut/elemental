import { getIsle, ISLES, routeOpen } from '../../isles/IslesRegistry';
import { ISLE_NAMES } from '../../potions/PotionDefs';
import { netCatch } from '../../isles/sea/Nets';
import { countFit, shipStats } from '../../isles/sea/ShipBlocks';
import * as Save from '../../isles/IslesSave';
import { SINS } from '../../isles/sea/Runes';
import { mulberry } from '../../isles/art/IsleArt';
import { deed, deedCount } from '../Deeds';
import { can } from '../Ladders';
import { elite, xpOn } from '../Lists';
import { tierOfIsle, xpAt } from '../Materials';
import { listOf, pay, spend } from '../Pay';
import { doneToday, gain, keep, level, markToday, SK } from '../Skills';
import { enrich } from './Haul';
import { charted, findCross, getIslet, ISLETS, marked, reachable } from './Islets';
import { type Pt } from './Parts';
import { SEA_H, SEA_W } from './Waters';

/** Cargo, charts, crew and bounties: the rules, for a dock, a quay and the sea alike. */

/** Once you have done one, anywhere will do. Until then it is the court that taught it. */
export const mayRun = (what: 'race' | 'chart' | 'smuggle', court?: string): boolean => (what === 'race' ? can('race') && (court === 'stormeye' || deedCount('race') > 0)
  : what === 'chart' ? can('chart') && (court === 'lodestar' || deedCount('chart') > 0) : can('smuggle') && (court === 'cloak' || deedCount('smuggle') > 0));

// ── Cargo ──────────────────────────────────────────────────────────────

export interface Dest extends Pt { to: string; name: string; tier: number; isle: string }
export function destOf(to: string): Dest | null {
  const [k, id] = to.split(':');
  if (k === 'islet') { const i = getIslet(id); return i ? { to, x: i.x, y: i.y, name: i.name, tier: i.tier, isle: '' } : null; }
  const d = getIsle(id);
  return d ? { to, x: d.chart.x * SEA_W, y: d.chart.y * SEA_H, name: ISLE_NAMES[id] ?? d.name, tier: tierOfIsle(id), isle: id } : null;
}
export const portOf = (isle: string): Pt => { const d = getIsle(isle); return d ? { x: d.chart.x * SEA_W, y: d.chart.y * SEA_H } : { x: 0, y: 0 }; };

const GOODS = ['Slag wool', 'Lamp oil', 'Salted eel', 'Glass beads', 'Church bells', 'Dried pears', 'Rope', 'Good hats', 'Ink', 'Candles', 'Playing cards', 'Roof tiles', 'A piano', 'Cheese', 'Mirrors', 'Umbrellas', 'Marbles', 'Live geese'];
const HOT = ['Unstamped gold', 'Forbidden hymns', 'Somebody\'s crown', 'A prisoner, in a barrel', 'Letters', 'Loaded dice', 'Royal honey'];
export interface Offer { to: Dest; what: string; coins: number; secs: number; hot: boolean }
const speed = (): number => { const b = Save.S().boat; return Math.max(110, shipStats(b.cells, b.upgrades).speed); };

/** Three cargoes, the same all hour at the same dock. */
export function cargoes(isle: string, court?: string): Offer[] {
  if (!can('cargo')) return [];
  const from = portOf(isle), hour = Math.floor(Date.now() / 3600_000), r = mulberry(hour * 31 + isle.length * 977 + isle.charCodeAt(0) * 13 + (SK().n.cargo ?? 0) * 7 + (SK().n.smuggle ?? 0) * 3);
  const isles = ISLES.filter((i) => i.id !== isle && routeOpen(i.id)).map((i) => destOf(`isle:${i.id}`)!);
  const islets = ISLETS.filter((i) => reachable(i) && !i.guns && i.tier <= 1 + level('seafaring') / 14).map((i) => destOf(`islet:${i.id}`)!);
  const near = (l: Dest[]): Dest[] => l.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
  const pool = [...isles, ...near(islets).slice(0, 5)], out: Offer[] = [], hots = mayRun('smuggle', court) ? 1 : 0;
  for (let i = 0; i < 3 + hots && pool.length; i++) {
    const to = pool.splice(Math.floor(r() * pool.length), 1)[0], d = Math.hypot(to.x - from.x, to.y - from.y), hot = i >= 3 || (hots === 1 && i === 0 && pool.length < 3);
    const base = 24 + d * 0.028 * (1 + to.tier * 0.28), mult = hot ? 3 * (court === 'cloak' ? 1.5 : 1) : 1;
    out.push({ to, what: hot ? HOT[Math.floor(r() * HOT.length)] : GOODS[Math.floor(r() * GOODS.length)], coins: Math.round(base * mult), secs: Math.round(d / (speed() * 0.74) + 22), hot });
  }
  return out;
}
/** The clock starts when the ship does: until then `until` holds the seconds, below nought. */
export function takeCargo(o: Offer): boolean { const s = SK(); if (s.cargo) return false; s.cargo = { to: o.to.to, what: o.what, pay: o.coins, until: -o.secs, ...(o.hot ? { hot: true as const } : {}) }; keep(); return true; }
export function startClock(): void { const c = SK().cargo; if (c && c.until < 0) { c.until = Date.now() - c.until * 1000; keep(); } }
export function dropCargo(): void { SK().cargo = null; keep(); }
/** Landed. What it paid, as lines to say. */
export function deliver(to: string): string[] {
  const s = SK(), c = s.cargo, d = destOf(to);
  if (!c || !d || c.to !== to) return [];
  const quick = c.until < 0 || Date.now() < c.until, hot = !!c.hot, k = quick ? 1.5 : 1;
  s.cargo = null;
  const n = Math.round((3 + d.tier) * (hot ? 3 : 1) * (quick ? 1.3 : 1));
  const won = pay(enrich([`coins:${Math.round(c.pay * k)}`, `good:sea${d.tier}:${n}`, `good:${Math.random() < 0.5 ? 'driftwood' : 'scrapiron'}:${n + 1}`, ...(Math.random() < (hot ? 0.5 : 0.16) ? [`crate:item-${hot || d.tier > 2 ? 'rare' : 'common'}`] : []), ...(hot && Math.random() < 0.25 ? ['part:refined:4'] : [])], d.isle || undefined));
  gain('seafaring', xpAt(d.tier, (hot ? 90 : 35) * (quick ? 1.25 : 1)) * xpOn(d.isle || undefined));
  return [`${c.what}: landed${quick ? ', and quickly' : ', late'}`, `+${listOf(won)}`, ...deed('cargo', 1, d.isle || undefined), ...(hot ? deed('smuggle', 1, d.isle || undefined) : [])];
}

// ── Charts ─────────────────────────────────────────────────────────────

/** Clear of isles, islands and stones, before there is a sea to ask. */
const clearOf = (x: number, y: number): boolean => ISLES.every((i) => Math.hypot(i.chart.x * SEA_W - x, i.chart.y * SEA_H - y) > 560) && Math.hypot(SEA_W / 2 - x, SEA_H / 2 - y) > 560
  && ISLETS.every((i) => Math.hypot(i.x - x, i.y - y) > 360) && SINS.every((s) => Math.hypot(s.at.x * SEA_W - x, s.at.y * SEA_H - y) > 400);
export function giveChart(): boolean {
  const s = SK();
  if (s.map) return false;
  const m = findCross(Math.max(1, Math.min(5, 1 + Math.floor(level('seafaring') / 20))), clearOf);
  if (!m) return false;
  s.map = m; keep();
  return true;
}
export const lodestarChart = (): 'had' | 'none' | 'ok' => { if (doneToday('lodestar-chart')) return 'had'; if (SK().map || !giveChart()) return 'none'; markToday('lodestar-chart'); return 'ok'; };

// ── Crew ───────────────────────────────────────────────────────────────

export const CREW: readonly { name: string; does: string; coins: number; color: number; hat: number }[] = [
  { name: 'Winchman', does: 'Mans the winch whenever your own hands are off it.', coins: 300, color: 0xc88a5a, hat: 0x3a6ad0 },
  { name: 'Gunner', does: 'The guns fire half as fast again, and the harpoon throws itself.', coins: 700, color: 0x8ab85a, hat: 0xd03a3a },
  { name: 'Netter', does: 'Takes the ship out while you are away, and trawls. Needs a net aboard.', coins: 1400, color: 0xa87ad0, hat: 0xe0a83a },
];
export const crewAt = (court?: string): boolean => can('crew') && (court === 'masque' || SK().crew > 0);
export const crewPrice = (n: number, court?: string): number => Math.round(CREW[n].coins * (court === 'masque' ? 0.5 : 1));
export function hire(court?: string): boolean {
  const s = SK(), c = CREW[s.crew];
  if (!c || !crewAt(court) || !spend([`coins:${crewPrice(s.crew, court)}`])) return false;
  s.crew++; if (s.crew === 3) s.left['crew:trawl'] = Date.now();
  keep();
  return true;
}
const HOUR = 3600_000;
/** Hours the netter has been out, up to a working day. Null without one, or without a net to cast. */
export function trawled(): number | null {
  const s = SK();
  if (s.crew < 3 || !can('crew') || !countFit(Save.S().boat.cells, 'net')) return null;
  return Math.min(elite('electricity') ? 12 : 8, (Date.now() - (s.left['crew:trawl'] ?? Date.now())) / HOUR);
}
export function takeTrawl(isle: string): string[] {
  const h = Math.floor(trawled() ?? 0), t = Math.max(1, Math.min(5, 1 + Math.floor(level('seafaring') / 20)));
  if (h < 1) return [];
  SK().left['crew:trawl'] = Date.now();
  const fish = Array.from({ length: h * 2 }, () => netCatch(isle).name), won = pay(enrich([`good:sea${t}:${h * 3}`, `good:driftwood:${h * 2}`, `good:scrapiron:${h * 2}`], isle));
  gain('seafaring', xpAt(t, 9) * h);
  return [`The nets, ${h} ${h === 1 ? 'hour' : 'hours'}: ${listOf(won)}`, `${fish.length} fish: ${listOf([...new Set(fish)].slice(0, 5))}`, ...deed('netted', fish.length, isle)];
}

// ── Bounties ───────────────────────────────────────────────────────────

/** Gulpers burst since the War Court last paid. A Leviathan counts five. */
export const bounty = (): number => (SK().n.bounty ?? 0);
export function claimBounty(): string[] {
  const s = SK(), n = bounty(), t = Math.max(1, Math.min(5, 1 + Math.floor(level('seafaring') / 20)));
  if (!n) return [];
  s.n.bounty = 0; keep();
  return [`${n} on the slate: ${listOf(pay([`coins:${n * (30 + t * 16)}`, `marks:${n}`, ...(n >= 10 ? ['crate:item-rare'] : [])]))}`];
}
/** Islands known of: been to, or marked. */
export const known = (id: string): boolean => charted(id) || marked(id);
export const sailorTier = (): number => Math.max(1, Math.min(5, 1 + Math.floor(level('seafaring') / 20)));

/** One turns up in a hold or a belly, now and then, for somebody who has followed one before. */
export const luckyChart = (percent: number): string[] => (can('chart') && deedCount('chart') > 0 && !SK().map && Math.random() * 100 < percent && giveChart() ? ['There was a treasure chart in there. The cross is on yours now'] : []);
