import type { FishDef } from '../../isles/IslesTypes';
import { fishIn } from '../../isles/content/stores';
import { getFishery } from '../../isles/IslesRegistry';
import * as Save from '../../isles/IslesSave';
import { courtSkill, PORT_WATER } from '../Courts';
import { deed } from '../Deeds';
import { can, needText } from '../Ladders';
import { xpOn } from '../Lists';
import { xpAt } from '../Materials';
import { listOf, pay } from '../Pay';
import { gain, keep, SK, tool } from '../Skills';
import { haulMult, helperHours, whole } from './Gear';
import { learnt, tierOfWater } from './Waters';

/** What fishes while you are away: a crab trap to each water, and a working net or two. Both are kept by water in `SK().left`, and fill until they are full. */

const HOUR = 3_600_000;
/** What one trap, or one net, takes in an hour. A trap does best in the pools it was made for. */
const TRAP_RATE = 0.75, NET_RATE = 5;
const trapKey = (w: string): string => `trap:${w}`, netKey = (w: string): string => `net:${w}`;
const hours = (since: number): number => Math.max(0, Math.min(helperHours(), (Date.now() - since) / HOUR));

/** The water a court's trap sits in: its own, or its isle's port. */
export const trapWater = (court: string, isle: string): string => courtSkill(court)?.water ?? PORT_WATER[isle];

export const trapSet = (w: string): boolean => SK().left[trapKey(w)] !== undefined;
const trapRate = (w: string): number => TRAP_RATE * Math.max(1, tool('trap')) * (w === 'tidewater-pools' ? 2 : 1);
export const trapHolds = (w: string): number => Math.floor(trapRate(w) * helperHours());
export const trapFill = (w: string): number => (trapSet(w) ? Math.floor(trapRate(w) * hours(SK().left[trapKey(w)]) + 1e-6) : 0);
export const trapWhy = (w: string): string | null => (!can('trap') || !learnt('trap', 'tidewater-pools', w) ? (learnt('trap', 'tidewater-pools', 'tidewater-pools') ? 'Land a fish in the Tide Pools first. That is where traps are learned.' : `Crab traps need ${needText('trap')}.`) : !tool('trap') ? 'You have no crab traps. They are made at a workbench.' : null);

/** Sets the trap, or empties it. Returns what to say. */
export function workTrap(w: string): { ok: boolean; say: string[]; got?: string[] } {
  const why = trapWhy(w), s = SK(), k = trapKey(w);
  if (why) return { ok: false, say: [why] };
  if (!trapSet(w)) { s.left[k] = Date.now(); keep(); return { ok: true, say: [`The trap is down. It holds ${trapHolds(w)}, and is full in ${helperHours()} hours.`] }; }
  const n = trapFill(w);
  if (!n) return { ok: false, say: ['Nothing in it yet.'] };
  s.left[k] = Date.now();
  const f = getFishery(w), tier = f ? tierOfWater(f) : 1, tokens: string[] = [], isle = f?.isle;
  let crabs = 0, pearls = 0;
  for (let i = 0; i < n; i++) if (Math.random() < 0.26) pearls++; else crabs++;
  if (crabs) { tokens.push(`fish:fish-crab:${crabs}`, `good:oil${tier}:${whole(crabs * haulMult(isle))}`); logged('fish-crab'); }
  if (pearls) tokens.push(`good:pearl:${pearls}`);
  const got = pay(tokens);
  gain('fishing', xpAt(tier, 5) * n * xpOn(isle));
  return { ok: true, got: tokens, say: [`Out of the trap: ${listOf(got)}.`, ...(crabs ? deed('fish:fish-crab', crabs, isle) : []), ...deed('trap', 1, isle)] };
}
function logged(id: string): void { if (!Save.hasActive()) return; for (const f of fishIn(null, true)) if (f.id === id) Save.logFish(id, Math.round(f.size[0] + Math.random() * 0.6 * (f.size[1] - f.size[0]))); }

// ── Nets ───────────────────────────────────────────────────────────────

export const netSet = (w: string): boolean => SK().left[netKey(w)] !== undefined;
export const netsOut = (): string[] => Object.keys(SK().left).filter((k) => k.startsWith('net:')).map((k) => k.slice(4));
export const netFill = (w: string): number => (netSet(w) ? Math.floor(NET_RATE * hours(SK().left[netKey(w)]) + 1e-6) : 0);
export const netHolds = (): number => NET_RATE * helperHours();
export const netWhy = (w: string): string | null => (!can('net') || !learnt('net', 'web-pool', w) ? (learnt('net', 'web-pool', 'web-pool') ? 'Land a fish in the Silk Pool first. That is where nets are learned.' : `Working nets need ${needText('net')}.`) : !tool('net') ? 'You have no working net. It is made at a workbench.' : null);

const lesser = (isle: string, ocean: boolean, w: string): FishDef[] => fishIn(isle, ocean, w).filter((f) => f.home !== 'rare' && f.fight <= 3 && f.wild !== 1);
function haul(w: string): string[] {
  const n = netFill(w), f = getFishery(w), counts = new Map<string, number>();
  delete SK().left[netKey(w)];
  if (!n || !f) return [];
  const pool = lesser(f.isle, f.ocean, w), tier = tierOfWater(f), total = pool.reduce((a, x) => a + x.weight, 0);
  for (let i = 0; i < n; i++) { let r = Math.random() * total; const one = pool.find((x) => (r -= x.weight) <= 0) ?? pool[0]; counts.set(one.id, (counts.get(one.id) ?? 0) + 1); }
  const got = pay([...[...counts].map(([id, c]) => `fish:${id}:${c}`), `good:oil${tier}:${whole(n * 0.7 * haulMult(f.isle))}`]);
  gain('fishing', xpAt(tier, 4) * n * xpOn(f.isle));
  return [`The net from ${f.name}: ${listOf(got)}.`, ...[...counts].flatMap(([id, c]) => deed(`fish:${id}`, c, f.isle)), ...deed('fish', n, f.isle)];
}
/** Puts a net down here, or hauls in the one that is. With none to spare, the one that has been out longest is brought here. */
export function workNet(w: string): { ok: boolean; say: string[] } {
  const why = netWhy(w);
  if (why) return { ok: false, say: [why] };
  const s = SK(), out: string[] = [];
  if (netSet(w)) { if (!netFill(w)) return { ok: false, say: ['The net is down. Nothing in it yet.'] }; out.push(...haul(w)); } else {
    const all = netsOut().sort((a, b) => s.left[netKey(a)] - s.left[netKey(b)]);
    while (all.length >= tool('net')) { const old = all.shift()!; out.push(...haul(old)); }
  }
  s.left[netKey(w)] = Date.now();
  keep();
  out.push(`The net is down. It holds ${netHolds()}, and is full in ${helperHours()} hours.`);
  return { ok: true, say: out };
}
