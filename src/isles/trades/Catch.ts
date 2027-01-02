import { crateForWin } from '../../potions/Crates';
import { note } from '../../quests/Quests';
import * as Save from '../IslesSave';
import * as Quests from '../systems/Quests';
import type { FishDef, FisheryDef } from '../IslesTypes';
import { getFish, getFishery } from '../IslesRegistry';
import { deed } from '../../skills/Deeds';
import { listOf, pay } from '../../skills/Pay';
import { xpOn } from '../../skills/Lists';
import { xpAt } from '../../skills/Materials';
import { gain, keep, markToday, SK } from '../../skills/Skills';
import { doubled, gradeLuck, haulMult, whole } from '../../skills/fishing/Gear';
import { bestGrade, GRADES, rollGrade } from '../../skills/fishing/Grades';
import { GORGER, isThief, OLD_GORGER } from '../../skills/fishing/Kinds';
import { bellyOf, emptied, oldHaul } from '../../skills/fishing/Belly';
import { seaWater, tierOfWater } from '../../skills/fishing/Waters';

/**
 * Landing a fish. It is weighed first (how big, how fine, and so how many it counts as), and banked once it is kept: a catch that
 * is staked or let go in between is never paid. Everything a fish pays is paid here, whether it was reeled in or beaten.
 */

export interface Landed {
  fish: FishDef; size: number; grade: number;
  /** As many fish as it counts for. */
  n: number;
  /** Out of `n`, what the chain, the depth and the like put on top of the grade. */
  extra: number;
  water?: string; isle: string; tier: number; campaign: boolean; first: boolean; best: number;
}
export interface Weighing { extra?: number; luck?: number; gilded?: boolean }

/** How much a fish bigger than its kind ever gets is worth over and above: one that has been let go keeps growing. */
const overgrown = (f: FishDef, size: number): number => Math.max(0, Math.min(5, Math.floor((size / f.size[1] - 1) * 2)));
export function weigh(f: FishDef, size: number, w: Pick<FisheryDef, 'isle' | 'tier'> & { id?: string }, campaign: boolean, o: Weighing = {}): Landed {
  const top = rollGrade(f, gradeLuck(campaign) * (o.luck ?? 1)), grade = o.gilded ? Math.min(4, top + 1) : top, log = Save.S().fishLog[f.id];
  const extra = (o.extra ?? 0) + overgrown(f, size), one = GRADES[grade].count + extra;
  return { fish: f, size, grade, extra, n: doubled() ? one * 2 : one, water: w.id, isle: w.isle, tier: tierOfWater(w), campaign, first: !log, best: log?.best ?? 0 };
}
/** Staked and won: one grade up. */
export function raiseGrade(l: Landed): void { const twice = l.n > GRADES[l.grade].count + l.extra; l.grade++; l.n = (GRADES[l.grade].count + l.extra) * (twice ? 2 : 1); }

export interface Banked { xp: number; oil: string; oils: number; tokens: string[]; got: string[]; news: string[] }
/** It is yours. `news` is what else happened because of it. */
export function bank(l: Landed): Banked {
  const { fish: f, n, isle, tier } = l, s = SK(), at = isle || undefined, news: string[] = [], oil = `oil${tier}`, oils = whole(n * haulMult(at) * (f.legend ? 10 : 1)), tokens = [`good:${oil}:${oils}`];
  Save.give(f.id, n);
  Save.logFish(f.id, l.size);
  if (f.home === 'spirit') tokens.push(`good:spiritscale:${1 + Math.floor(n / 4)}`);
  if (f.legend) { tokens.push('good:legendscale:2'); delete s.dry[`legend:${l.water}`]; markToday(`legend:${l.water}`); }
  if (f.home === 'ocean' && Math.random() < 0.04) tokens.push('good:pearl:1');
  const got = pay(tokens);
  // A fine catch is worth all of itself in goods, and rather less than that in what it teaches.
  const xp = gain('fishing', xpAt(tier, 9 + f.fight * 1.5) * (f.legend ? 12 : f.home === 'spirit' ? 1.6 : 1) * (1 + (n - 1) * 0.3) * xpOn(at)).xp;
  if (l.grade > bestGrade(f.id)) { s.grades[f.id] = l.grade; keep(); }
  // A fine one counts as several to everybody who is counting. Only the last word of each is worth hearing.
  let told: string[] = [];
  for (let i = 0; i < n; i++) { const m = Quests.notify({ kind: 'fish', fish: f.id }); if (m.length) told = m; note({ on: 'fish', fish: f.id, home: f.home, isle, size: Math.min(1, (l.size - f.size[0]) / Math.max(1, f.size[1] - f.size[0])) }); }
  news.push(...told, ...deed('fish', n, at), ...deed(`fish:${f.id}`, n));
  if (l.water) news.push(...deed(`caught:${l.water}`, n));
  if (l.grade >= 2) news.push(...deed('grade:silver', 1, at));
  if (l.grade >= 3) news.push(...deed('grade:gold', 1, at));
  if (l.grade >= 4) news.push(...deed('grade:diamond', 1, at));
  if (f.legend) news.push(...deed('legend', 1, at));
  if (l.water === 'caldera-lava') news.push(...deed('lava', n));
  if (l.water === 'corona-glasspool') news.push(...deed('glass', n));
  return { xp, oil, oils, tokens, got, news };
}
/** "Gold Perch: 28 cm, counts as 5." */
export const landedText = (l: Landed): string => `${l.grade ? `${GRADES[l.grade].name} ` : ''}${l.fish.name}: ${l.size} cm${l.n > 1 ? `, counts as ${l.n}` : ''}${l.first ? '  (new!)' : l.size > l.best ? '  (record!)' : ''}`;

/** Weighed and banked in one go, for a catch that nobody gets to think about. */
export function landFish(f: FishDef, size: number, isle: string, campaign: boolean, water?: string): string[] {
  const w = (water && (getFishery(water) ?? seaWater(water, isle))) || { isle }, l = weigh(f, size, w, campaign), b = bank(l);
  return [landedText(l), `+${listOf(b.got)}`, `+${b.xp} xp`, ...b.news];
}

/** A Snatcher, a Gorger or the Old Gorger, and everything inside it. */
export function landThief(f: FishDef, water: string, isle: string): string[] {
  const at = isle || undefined, tier = tierOfWater(getFishery(water) ?? seaWater(water, isle) ?? { isle }), old = f.id === OLD_GORGER.id, big = old || f.id === GORGER.id, counts = new Map<string, number>();
  // The Old Gorger is nobody's in particular: whatever this water's own Snatcher has is still in that.
  for (const id of old ? oldHaul(water) : emptied(water)) counts.set(id, (counts.get(id) ?? 0) + 1);
  const ate = [...counts.values()].reduce((n, c) => n + c, 0), out: string[] = [];
  const tokens = [...[...counts].map(([id, n]) => `fish:${id}:${n}`), `good:oil${tier}:${whole((ate * 1.5 + 2) * haulMult(at))}`, `good:bigfin:${old ? 6 : (big ? 2 : 1) + Math.floor(ate / 4)}`, ...(big ? ['good:pearl:2'] : []), ...(old ? ['good:legendscale:1', `crate:treasure-epic`] : [])];
  const got = pay(tokens);
  if (old) markToday('old-gorger');
  gain('fishing', (xpAt(tier, old ? 260 : big ? 110 : 40) + xpAt(tier, 10) * ate) * xpOn(at));
  out.push(`${f.name}! This was inside it.`);
  for (let i = 0; i < got.length; i += 3) out.push(listOf(got.slice(i, i + 3)));
  for (const [id, n] of counts) { const d = getFish(id); if (d) Save.logFish(id, Math.round(d.size[0] + Math.random() * (d.size[1] - d.size[0]))); out.push(...deed(`fish:${id}`, n)); for (let i = 0; i < n; i++) out.push(...Quests.notify({ kind: 'fish', fish: id })); }
  out.push(...deed('fish', Math.max(1, ate), at), ...deed(`caught:${water}`, Math.max(1, ate)), ...deed('snatcher', 1, at), ...(big ? deed('gorger', 1, at) : []));
  return out;
}

/** A fish that came out of the water swinging, and lost. */
export function beatFish(f: FishDef, size: number, isle: string, water?: string): string[] {
  const purse = pay([`coins:${12 + f.fight * 9}`, `crate:${crateForWin(8 + f.fight * 9)}`]);
  return [...(isThief(f.id) ? landThief(f, water ?? '', isle) : landFish(f, size, isle, true, water)), `+${purse[0]}`, purse[1], ...deed('fishfight')];
}

/** How likely a landed fish is to fight for it. */
export const wildness = (f: FishDef): number => f.wild ?? [0, 0.01, 0.03, 0.08, 0.2, 0.35][f.fight] ?? 0;
/** What a Snatcher has in it, for a prompt. */
export const carrying = (water: string): number => bellyOf(water).ate.length;
