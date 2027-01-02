import type { FishDef } from '../../isles/IslesTypes';
import { can } from '../Ladders';
import { keep, SK } from '../Skills';

/** Plain, Bronze, Silver, Gold, Diamond: how fine a fish is, and how many it counts as. */

export const GRADES: readonly { name: string; count: number; color: number }[] = [
  { name: '', count: 1, color: 0xdfe8ee }, { name: 'Bronze', count: 2, color: 0xd08a4a }, { name: 'Silver', count: 3, color: 0xd8e4f0 }, { name: 'Gold', count: 5, color: 0xffcc3a }, { name: 'Diamond', count: 10, color: 0x8af4ff },
];
/** The best grade there is yet. */
export const topGrade = (): number => (can('grade-diamond') ? 4 : can('grade-gold') ? 3 : can('grade-silver') ? 2 : can('grade-bronze') ? 1 : 0);
const ODDS = [0, 0.17, 0.075, 0.024, 0.004];
/** Certain by this many of a kind. */
export const SURE: Record<3 | 4, number> = { 3: 60, 4: 300 };

/** How fine this one is. Counts it towards the sure ones, so ask once for each fish landed. */
export function rollGrade(f: FishDef, luck: number, rng: () => number = Math.random): number {
  const top = topGrade(), dry = SK().dry;
  let g = 0, r = rng();
  for (let i = top; i > 0 && !g; i--) { const p = ODDS[i] * luck; if (r < p) g = i; else r -= p; }
  for (const i of [3, 4] as const) {
    if (top < i) continue;
    const k = `${i === 3 ? 'gold' : 'diamond'}:${f.id}`, n = (dry[k] ?? 0) + 1;
    if (n >= SURE[i]) g = Math.max(g, i);
    if (g >= i) delete dry[k]; else dry[k] = n;
  }
  keep();
  return g;
}
export const untilSure = (fish: string, g: 3 | 4): number => SURE[g] - (SK().dry[`${g === 3 ? 'gold' : 'diamond'}:${fish}`] ?? 0);
export const bestGrade = (fish: string): number => SK().grades[fish] ?? 0;

/** May this catch still be staked? `staked`: how often it has been already. The Card pond's house plays fairer than most. */
export const mayWager = (grade: number, staked: number): boolean => grade < topGrade() && staked < (can('grade-twice') ? 2 : can('grade-wager') ? 1 : 0);
export const wagerOdds = (water: string): number => (water === 'card-pond' ? 0.64 : 0.5);
