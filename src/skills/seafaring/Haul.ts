import { can } from '../Ladders';
import { elite, yieldOn } from '../Lists';
import { CLOTH, METAL, TIMBER, xpAt } from '../Materials';
import { split } from '../Pay';
import { bonus, socketCount } from '../Skills';

/** What the sea gives up. Everything a ship is made of is in here, so that a sailor needs nobody else's trade to build any of them. */

type Roll = readonly [weight: number, tokens: readonly string[]];
export const pick = <T>(list: readonly T[], r = Math.random): T => list[Math.floor(r() * list.length)];
export function roll(table: readonly Roll[]): string[] {
  let r = Math.random() * table.reduce((n, [w]) => n + w, 0);
  return [...(table.find(([w]) => (r -= w) <= 0) ?? table[0])[1]];
}
/** Of a hundred, with the winch's lucky stones. */
export const lucky = (percent: number): boolean => Math.random() * 100 < percent * (1 + 0.06 * socketCount('luck', 'winch'));
/** Materials by what the sailor, the isle and the ship's hold add to them. */
export function enrich(tokens: readonly string[], isle: string | undefined, hold = 1): string[] {
  const k = bonus('seafaring') * yieldOn(isle) * hold * (1 + 0.05 * socketCount('yield', 'winch'));
  return tokens.map((t) => { const [kind, a, n] = split(t); if (kind !== 'good' || n < 2) return t; const x = n * k; return `good:${a}:${Math.floor(x) + (Math.random() < x % 1 ? 1 : 0)}`; });
}
const sea = (t: number, n: number): string => `good:sea${t}:${n}`, g = (id: string, n: number): string => `good:${id}:${n}`;

/** One crate adrift. */
export function flotsam(t: number): string[] {
  return roll([
    [30, [g('driftwood', 2)]], [22, [g('scrapiron', 2)]], [24, [sea(t, 2)]], [8, [g(CLOTH[t], 2)]], [7, [g(TIMBER[t], 2)]], [6, [`coins:${14 + t * 8}`]],
    [3, ['part:wood:2']], [2, ['seed:flax:1']], [1.2, [`crate:item-${t > 3 ? 'rare' : 'common'}`]], [0.8 + t * 0.3, [g('ambergris', 1)]],
  ]);
}

export type WreckKind = 'small' | 'hold' | 'war' | 'gold' | 'ghost' | 'king';
export interface WreckDef {
  kind: WreckKind; name: string; rung: string; open: () => boolean; tier: number;
  /** How good a winch it takes, and how many pieces come up. */
  winch: number; pieces: number;
  /** A hatch to force for the last of it. */
  hatch: boolean;
  /** How heavy a piece is, and how long the hull is drawn. */
  weight: number; len: number; xp: number;
  /** How far off the chart shows it. */
  far: number;
}
export const WRECKS: readonly WreckDef[] = [
  { kind: 'small', name: 'Small wreck', rung: 'wreck', open: () => can('wreck'), tier: 1, winch: 0, pieces: 3, hatch: false, weight: 1, len: 92, xp: 20, far: 1700 },
  { kind: 'hold', name: 'Merchantman', rung: 'wreck-hold', open: () => can('wreck-hold'), tier: 2, winch: 0, pieces: 4, hatch: true, weight: 1.25, len: 150, xp: 26, far: 1900 },
  { kind: 'war', name: 'Warship', rung: 'wreck-war', open: () => can('wreck-war'), tier: 3, winch: 3, pieces: 5, hatch: true, weight: 1.6, len: 190, xp: 30, far: 2100 },
  { kind: 'gold', name: 'Treasure ship', rung: 'wreck-gold', open: () => can('wreck-gold'), tier: 4, winch: 4, pieces: 5, hatch: true, weight: 1.8, len: 180, xp: 36, far: 2300 },
  { kind: 'ghost', name: 'Ghost ship', rung: 'wreck-ghost', open: () => can('wreck-ghost'), tier: 4, winch: 4, pieces: 5, hatch: true, weight: 1.5, len: 180, xp: 52, far: 0 },
  { kind: 'king', name: 'The King\'s Fleet', rung: 'wreck-king', open: () => can('wreck-king'), tier: 5, winch: 4, pieces: 6, hatch: true, weight: 2, len: 220, xp: 52, far: 2600 },
];
export const wreckDef = (k: WreckKind): WreckDef => WRECKS.find((w) => w.kind === k)!;
export const wreckXp = (k: WreckKind): number => { const d = wreckDef(k); return xpAt(d.tier, d.xp); };

/** One piece off a wreck. `clean`: it came up without the strain ever reaching the red. */
export function piece(k: WreckKind, clean: boolean, sideTier = 0): string[] {
  const d = wreckDef(k), t = d.tier, s = Math.max(t, sideTier), out = {
    small: () => roll([[30, [g('driftwood', 4)]], [26, [g('scrapiron', 4)]], [24, [sea(1, 3)]], [10, ['part:wood:4']], [7, [g('brasslode', 3)]], [3, ['part:mast:1']]]),
    hold: () => roll([[24, [g('driftwood', 6), g('scrapiron', 2)]], [24, [g('scrapiron', 6)]], [20, [sea(1, 4), sea(2, 1)]], [12, [g(CLOTH[2], 3)]], [10, [g(TIMBER[2], 3)]], [6, ['part:scrap:4']], [4, ['part:net:1']]]),
    war: () => roll([[30, [g('scrapiron', 10)]], [18, [g(METAL[3], 3)]], [18, [sea(3, 3)]], [14, ['part:scrap:5']], [12, ['part:refined:3']], [8, ['part:cannon:1']]]),
    gold: () => roll([[24, ['coins:90', sea(4, 2)]], [20, [g(METAL[4], 3)]], [18, [sea(4, 4)]], [16, [g(CLOTH[4], 3), g('pearl', 1)]], [10, ['crate:treasure-rare']], [8, [g('relic', 2)]], [4, [g('kingsgold', 1)]]]),
    ghost: () => roll([[40, [sea(4, 6)]], [18, [g(TIMBER[4], 4)]], [14, [g('spiritscale', 1), sea(4, 3)]], [12, ['part:refined:4']], [8, ['crate:item-epic']], [8, [g('ambergris', 2)]]]),
    king: () => roll([[30, [sea(5, 5)]], [18, [g(METAL[5], 4)]], [16, [g(TIMBER[5], 3), g(CLOTH[5], 2)]], [14, ['part:refined:6']], [12, ['crate:treasure-epic']], [10, [g('kingsgold', 1)]]]),
  }[k]();
  // What lies in a side sea is soaked in it.
  if (s > t) out.push(sea(s, 2));
  if (clean) out.push(lucky(8) ? 'part:wood:2' : sea(s, 1));
  return out;
}
/** What is behind the hatch. */
export function holdLoot(k: WreckKind): string[] {
  const t = wreckDef(k).tier;
  return {
    small: () => [g('driftwood', 3)],
    hold: () => [sea(2, 3), ...roll([[40, ['crate:item-common']], [22, ['part:scrap:6']], [16, ['part:cannon:1']], [14, ['part:net:1', 'coins:60']], [8, ['crate:item-rare']]])],
    war: () => [sea(3, 5), ...roll([[36, ['part:cannon:1']], [24, ['part:refined:6']], [20, ['part:engine:1']], [20, ['crate:item-rare']]])],
    gold: () => ['coins:160', sea(4, 5), ...roll([[36, ['crate:treasure-epic']], [30, ['crate:item-epic']], [18, [g('kingsgold', 1)]], [16, ['orbs:4']]])],
    ghost: () => [sea(4, 8), ...roll([[40, ['crate:item-epic']], [30, [g('ambergris', 3)]], [30, ['part:engine:1', 'part:refined:6']]])],
    king: () => [g('kingsgold', 1), sea(5, 8), ...roll([[50, ['crate:treasure-legend']], [30, ['crate:item-legend']], [20, [g('kingsgold', 1), 'nuclei:1']]])],
  }[k]().concat(lucky(3 + t) ? ['orbs:1'] : []);
}

/** At the end of a current. `chain`: how many have been ridden one after another to get here; `best`: the better of two ways. */
export function cache(t: number, chain = 0, best = false): string[] {
  const k = 1 + chain * 0.6 + (best ? 0.6 : 0), n = (x: number): number => Math.max(2, Math.round(x * k));
  const crate = lucky((best ? 30 : 9) + chain * 16) ? [`crate:${Math.random() < 0.5 ? 'item' : 'treasure'}-${t + chain >= 5 ? 'epic' : t + chain >= 2 ? 'rare' : 'common'}`] : [];
  return [sea(t, n(4)), ...roll([[3, [g('driftwood', n(4))]], [3, [g('scrapiron', n(4))]], [2, [g(CLOTH[t], n(2))]], [2, [g(TIMBER[t], n(2))]]]), `coins:${Math.round((16 + t * 14) * k)}`, ...crate, ...(lucky(3 + t) ? [g('ambergris', 1)] : [])];
}
export const greatCache = (t: number): string[] => [sea(t, 16), g('ambergris', 3), 'orbs:5', 'crate:treasure-epic', 'crate:item-epic', 'part:refined:8', ...(t > 3 ? [g('kingsgold', 1)] : [])];

/** Off a Gulper, besides what it had eaten. */
export const gulperLoot = (t: number, big: boolean): string[] => [sea(t, big ? 5 : 2), ...(lucky(big ? 90 : 34) ? [g('ambergris', big ? 2 : 1)] : [])];
export const leviLoot = (old: boolean): string[] => (old
  ? [g('levitooth', 3), g('kingsgold', 1), sea(5, 14), g('ambergris', 5), 'crate:treasure-legend', 'crate:item-legend', 'orbs:8']
  : [g('levitooth', 1), sea(5, 6), g('ambergris', 3), lucky(50) ? 'crate:item-epic' : 'crate:treasure-epic']);
/** Kill pays all it ate and half again. */
export function halfAgain(tokens: readonly string[]): string[] {
  return tokens.flatMap((t) => { const [k, a, n] = split(t); if (k === 'coins') return [`coins:${Math.round(Number(a) * 1.5)}`]; if (k === 'good' || k === 'part') return [`${k}:${a}:${Math.ceil(n * 1.5)}`]; return Math.random() < 0.5 ? [t, t] : [t]; });
}
/** More Gulpers, for whoever finished the elite checklist that says so. */
export const moreGulpers = (): number => (elite('slime') ? 1.25 : 1);
