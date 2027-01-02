import type { FishDef } from '../../isles/IslesTypes';
import { fishIn } from '../../isles/content/stores';
import { can } from '../Ladders';
import { doneToday, keep, SK } from '../Skills';
import { GORGER, OLD_GORGER, SNATCHER } from './Kinds';
import { rulesOf } from './Waters';

/** What each water's Snatcher has in it. It is kept: one that gets away is fatter when it is next seen, and one with a tag steals by itself. */

const MAX = 12, TAG_MS = 10 * 60_000;
/** How many fish make a Gorger. */
export const GORGED = 5;

export interface Belly { ate: string[]; tag?: number }
const blank: Belly = { ate: [] };
export function bellyOf(water: string): Belly {
  const b = SK().bellies[water];
  if (!b) return blank;
  if (b.tag !== undefined) {
    const due = Math.min(MAX - b.ate.length, Math.floor((Date.now() - b.tag) / TAG_MS));
    if (due > 0) { for (let i = 0; i < due; i++) b.ate.push(steal(water)); b.tag += due * TAG_MS; keep(); }
  }
  return b;
}
/** Something a thief could have had here. */
function steal(water: string): string {
  const pool = fishIn(waterIsle(water), water.endsWith('-sea') || water.startsWith('sea-'), water).filter((f) => f.wild !== 1);
  let r = Math.random() * pool.reduce((n, f) => n + f.weight, 0);
  return (pool.find((f) => (r -= f.weight) <= 0) ?? pool[0])?.id ?? 'fish-perch';
}
let waterIsle: (water: string) => string = () => 'fire';
/** `Fishing.ts` names the isle a water is in, as the sea's depends on where the ship is. */
export function bindIsle(f: (water: string) => string): void { waterIsle = f; }

/** It has eaten another. Before it was known to keep them, it only ever had the one. */
export function swallow(water: string, fish: string): Belly {
  const all = SK().bellies, b = bellyOf(water);
  const ate = can('snatch-full') || b.tag !== undefined ? [...b.ate, fish].slice(-MAX) : [fish];
  all[water] = { ate, ...(b.tag !== undefined ? { tag: b.tag } : {}) };
  keep();
  return all[water];
}
/** Landed: all of it is yours. */
export function emptied(water: string): string[] { const ate = [...bellyOf(water).ate]; delete SK().bellies[water]; keep(); return ate; }
/** Let go again with a tag in it, and everything it had still inside. */
export function tagged(water: string): void { SK().bellies[water] = { ate: bellyOf(water).ate, tag: Date.now() }; keep(); }
export const hasTag = (water: string): boolean => bellyOf(water).tag !== undefined;

/** May a Snatcher come to this water at all? */
export const thieving = (water: string): boolean => can('snatch') && (!rulesOf(water).length || can('snatch-lava'));
/** Which of them it is, by what is in it. The Old Gorger comes once a day at most, to whatever water it likes. */
export function thiefFor(water: string, old: boolean): FishDef { return old ? OLD_GORGER : can('snatch-gorge') && bellyOf(water).ate.length >= GORGED ? GORGER : SNATCHER; }
export const oldAbout = (called: boolean): boolean => can('snatch-old') && !doneToday('old-gorger') && Math.random() < (called ? 0.3 : 0.08);
/** The Old Gorger has more than any water could give it. */
export const oldHaul = (water: string): string[] => Array.from({ length: 10 }, () => steal(water));
