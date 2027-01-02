import { ISLE_NAMES } from '../potions/PotionDefs';
import { courtsOf, ISLE_IDS, PORT_WATER } from './Courts';
import { deedCount, hearDeeds } from './Deeds';
import { FOCUS_LISTS } from './FocusHomes';
import { tierOfIsle } from './Materials';
import { keep, SK } from './Skills';

/**
 * Checklists: four to an isle, each mixing its skills with its fights. Finishing one pays once and gives something for good.
 * The tasks are built from what the isle has, so a court that changes skill changes its checklist with it.
 */

export type ListTier = 'easy' | 'medium' | 'hard' | 'elite';
export const LIST_TIERS: readonly ListTier[] = ['easy', 'medium', 'hard', 'elite'];
export interface Task { text: string; what: string; n: number }
const isle = (id: string): string => ISLE_NAMES[id] ?? id;
const courtName = (c: string): string => c[0].toUpperCase() + c.slice(1);

const built = new Map<string, Task[]>();
export function tasksOf(id: string, tier: ListTier): Task[] {
  const key = `${id}:${tier}`, hit = built.get(key);
  if (hit) return hit;
  const mines = courtsOf(id, 'mining').map((c) => c.court), waters = courtsOf(id, 'fishing'), t = tierOfIsle(id), here = (w: string): string => `${w}@${id}`, out: Task[] = [], add = (text: string, what: string, n = 1): void => { out.push({ text, what, n }); };
  if (tier === 'easy') {
    add(`Win 4 fights on ${isle(id)}`, here('slain'), 4);
    add('Free a court', here('freecourt'));
    for (const m of mines) add(`Clear the first floor of the ${courtName(m)} mine`, `floor:${m}`);
    for (const w of waters) add(`Land 3 fish in ${courtName(w.court)}`, `caught:${w.water}`, 3);
    add('Fish off the port', `caught:${PORT_WATER[id]}`); add('Harvest 3 plants here', here('harvest'), 3);
  } else if (tier === 'medium') {
    for (const m of mines) add(`Beat the guardian on floor 3 of the ${courtName(m)} mine`, `guard:${m}:3`);
    add(`Dig ${60 + t * 15} ore here`, here('mined'), 60 + t * 15); add(`Land ${20 + t * 3} fish here`, here('fish'), 20 + t * 3); add('Harvest 15 plants here', here('harvest'), 15);
    add('Free three courts', here('freecourt'), 3); add('Bring a cargo in here', here('cargo')); add('Do 2 jobs from any board', 'job', 2 + t);
  } else if (tier === 'hard') {
    for (const m of mines) add(`Beat the guardian on floor 6 of the ${courtName(m)} mine`, `guard:${m}:6`);
    add('Follow 5 veins here to their Hearts', here('vein'), 5); add('Land a Snatcher here', here('snatcher')); add('Grow a giant here', here('giant')); add('Squash 5 grubs here', here('grub'), 5);
    add('Free all six courts', here('freecourt'), 6); add(`Land ${3 + t} fish of Gold here`, here('grade:gold'), 3 + t);
  } else {
    for (const m of mines) add(`Beat the guardian on floor 9 of the ${courtName(m)} mine`, `guard:${m}:9`);
    add('Beat a Glutton here', here('glutton')); add('Land a Legend here', here('legend')); add('Bring up a Diamond fish here', here('grade:diamond')); add('Grow something prismatic here', here('prismatic'));
    add('Beat the monarch here', here('monarch')); add('Sink 3 Leviathans', 'leviathan', 3);
  }
  built.set(key, out);
  return out;
}
export const taskDone = (t: Task): boolean => deedCount(t.what) >= t.n;
/** Its reward has been paid: the perk is on for good. */
export const ladderDone = (id: string, tier: ListTier): boolean => SK().paid.includes(`list:${id}:${tier}`);

/** What each tier gives for good, besides what it pays. */
export const PERKS: Record<ListTier, (id: string) => string> = {
  easy: (id) => `+10% xp from everything on ${isle(id)}.`, medium: (id) => `+10% of everything gathered on ${isle(id)}.`, hard: (id) => `Jobs on ${isle(id)} pay half as many Marks again.`, elite: (id) => ELITE[id],
};
/** The elite perks work everywhere. Each is read by name where it matters: `elite('fire')`. */
export const ELITE: Record<string, string> = {
  fire: 'Everywhere: every dig starts with 3 kegs you did not bring.', water: 'Everywhere: fish bite a fifth sooner.', life: 'Everywhere: giants and crosses come a quarter more often.', air: 'Everywhere: twice as many stars fall in the mines.',
  earth: 'Everywhere: crafting gives a quarter more xp.', electricity: 'Everywhere: helpers work for 12 hours, not 8.', slime: 'Everywhere: Eaters, Snatchers, Grubs and Gulpers come a quarter more often.', fate: 'Everywhere: better grades come a quarter more often.',
  sound: 'Everywhere: veins run one piece longer, to better Hearts.', light: 'Everywhere: 10% more of everything you gather.',
};
export const elite = (id: string): boolean => ladderDone(id, 'elite');
export const PAYS: Record<ListTier, (id: string) => string[]> = {
  easy: (id) => [`focus:${FOCUS_LISTS[`${id}:easy`]}`, 'marks:5', 'crate:item-common'], medium: (id) => [`focus:${FOCUS_LISTS[`${id}:medium`]}`, 'marks:12', 'crate:item-rare'],
  hard: () => ['marks:25', 'orbs:5', 'crate:item-epic'], elite: () => ['marks:60', 'orbs:10', 'crate:item-legend'],
};
export const listReady = (id: string, tier: ListTier): boolean => !ladderDone(id, tier) && tasksOf(id, tier).every(taskDone);

/** More of what is gathered on an isle, from checklists, Marks and the sack. */
export function yieldOn(id?: string): number {
  return 1 + (id && ladderDone(id, 'medium') ? 0.1 : 0) + (elite('light') ? 0.1 : 0) + (SK().bought.includes('sack') ? 0.1 : 0);
}
export const xpOn = (id?: string): number => 1 + (id && ladderDone(id, 'easy') ? 0.1 : 0);

// A finished task says so, once.
hearDeeds((what, n) => {
  const out: string[] = [], now = deedCount(what);
  for (const id of ISLE_IDS) for (const tier of LIST_TIERS) for (const t of tasksOf(id, tier)) {
    if (t.what !== what || now < t.n || now - n >= t.n) continue;
    if (listReady(id, tier)) out.push(`${isle(id)}: the ${tier} checklist is done. Collect it in the TAB menu.`);
    else out.push(`Checklist: ${t.text}`);
  }
  return out;
});
export function markList(id: string, tier: ListTier): void { SK().paid.push(`list:${id}:${tier}`); keep(); }
