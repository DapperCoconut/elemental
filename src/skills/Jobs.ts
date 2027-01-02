import { can, needText } from './Ladders';
import { courtsOf, ISLE_IDS } from './Courts';
import { getMat, tierOfIsle } from './Materials';
import { deed, hearDeeds } from './Deeds';
import { gain, type Job, keep, level, SK, type SkillId, skillDef, xpFor } from './Skills';
import { ISLE_NAMES } from '../potions/PotionDefs';
import { ladderDone } from './Lists';

/**
 * Job boards: one in every court. A board offers three jobs, one is taken at a time, and doing them in a row pays more. Jobs pay xp and
 * Marks. They only ever ask for what the player can already do.
 */

/** Ranks of the boards, by jobs done. Each pays better, and asks for more. */
export const RANKS: readonly { name: string; at: number; marks: number }[] = [
  { name: 'Hand', at: 0, marks: 3 }, { name: 'Journeyman', at: 8, marks: 4 }, { name: 'Foreman', at: 25, marks: 6 }, { name: 'Master', at: 60, marks: 8 }, { name: 'Legend', at: 120, marks: 11 },
];
export const rankNow = (): number => { const n = SK().n.job ?? 0; let r = 0; RANKS.forEach((x, i) => { if (n >= x.at) r = i; }); return r; };
/** Every fifth in a row pays double and a half, and every tenth five times. */
export const streakPay = (streak: number): number => (streak % 10 === 0 ? 5 : streak % 5 === 0 ? 2.5 : 1);

interface Kind { id: string; skill: Job['skill']; what: (isle: string) => string; n: [number, number]; text: (n: number, isle: string) => string; rung?: string; /** Xp of one, at the isle's tier. */ xp: number; boss?: true; ok?: (isle: string) => boolean }
const has = (s: SkillId) => (isle: string): boolean => courtsOf(isle, s).length > 0;
const at = (w: string) => (isle: string): string => `${w}@${isle}`;
const name = (isle: string): string => (ISLE_NAMES[isle] ?? isle).replace(/^the /, 'the ');
const METALS = ['', 'brasslode', 'boneiron', 'brandsteel', 'duskgold', 'sunsteel'];
const KINDS: readonly Kind[] = [
  { id: 'hunt', skill: 'hunting', what: at('slain'), n: [3, 7], text: (n, i) => `Win ${n} fights on ${name(i)}`, xp: 0 },
  { id: 'prince', skill: 'hunting', what: at('prince'), n: [1, 2], text: (n, i) => `Beat ${n === 1 ? 'a prince' : `${n} princes`} of ${name(i)}`, xp: 0, boss: true },
  { id: 'dig', skill: 'mining', what: at('mined'), n: [35, 90], text: (n, i) => `Dig ${n} ore out of ${name(i)}`, xp: 1.4, ok: has('mining') },
  { id: 'metal', skill: 'mining', what: (i) => `mined:${METALS[tierOfIsle(i)]}`, n: [14, 36], text: (n, i) => `Dig up ${n} ${getMat(METALS[tierOfIsle(i)])!.name}`, xp: 3, ok: has('mining') },
  { id: 'vein', skill: 'mining', what: () => 'vein', n: [3, 8], text: (n) => `Follow ${n} veins to their Hearts`, rung: 'vein', xp: 14 },
  { id: 'eater', skill: 'mining', what: () => 'eater', n: [2, 6], text: (n) => `Beat ${n} Ore Eaters`, rung: 'eater', xp: 18 },
  { id: 'glutton', skill: 'mining', what: () => 'glutton', n: [1, 1], text: () => 'Beat a Glutton', rung: 'eater-glutton', xp: 120, boss: true },
  { id: 'fish', skill: 'fishing', what: at('fish'), n: [6, 14], text: (n, i) => `Land ${n} fish on ${name(i)}`, xp: 7, ok: has('fishing') },
  { id: 'grade', skill: 'fishing', what: () => 'grade:silver', n: [2, 6], text: (n) => `Land ${n} fish of Silver or better`, rung: 'grade-silver', xp: 18 },
  { id: 'snatch', skill: 'fishing', what: () => 'snatcher', n: [1, 3], text: (n) => `Land ${n === 1 ? 'a Snatcher' : `${n} Snatchers`}`, rung: 'snatch', xp: 40 },
  { id: 'gorge', skill: 'fishing', what: () => 'gorger', n: [1, 1], text: () => 'Beat a Gorger', rung: 'snatch-gorge', xp: 130, boss: true },
  { id: 'crop', skill: 'gardening', what: at('harvest'), n: [4, 10], text: (n, i) => `Harvest ${n} plants on ${name(i)}`, xp: 10, ok: has('gardening') },
  { id: 'grub', skill: 'gardening', what: () => 'grub', n: [3, 8], text: (n) => `Squash ${n} Greedy Grubs`, rung: 'grub', xp: 12 },
  { id: 'giant', skill: 'gardening', what: () => 'giant', n: [1, 3], text: (n) => `Grow ${n === 1 ? 'a giant' : `${n} giants`}`, rung: 'giant', xp: 45 },
  { id: 'queen', skill: 'gardening', what: () => 'grubqueen', n: [1, 1], text: () => 'Beat a Grub Queen', rung: 'grub-queen', xp: 130, boss: true },
  { id: 'wreck', skill: 'seafaring', what: () => 'wreck', n: [2, 6], text: (n) => `Strip ${n} wrecks`, rung: 'wreck', xp: 18 },
  { id: 'cargo', skill: 'seafaring', what: () => 'cargo', n: [1, 3], text: (n) => `Deliver ${n === 1 ? 'a cargo' : `${n} cargoes`}`, rung: 'cargo', xp: 35 },
  { id: 'current', skill: 'seafaring', what: () => 'current', n: [2, 5], text: (n) => `Ride ${n} currents to the end`, rung: 'current', xp: 22 },
  { id: 'gulp', skill: 'seafaring', what: () => 'gulper', n: [2, 5], text: (n) => `Sink ${n} Gulpers`, rung: 'gulp', xp: 24 },
  { id: 'levi', skill: 'seafaring', what: () => 'leviathan', n: [1, 1], text: () => 'Sink a Leviathan', rung: 'gulp-levi', xp: 140, boss: true },
  { id: 'brew', skill: 'crafting', what: () => 'craft:potions', n: [3, 8], text: (n) => `Brew ${n} potions`, xp: 9 },
  { id: 'make', skill: 'crafting', what: () => 'craft', n: [5, 14], text: (n) => `Make ${n} things at a workbench`, xp: 6 },
];
const jobKind = (id: string): Kind | undefined => KINDS.find((k) => id.startsWith(`${k.id}@`));
const open = (k: Kind, isle: string): boolean => (!k.rung || can(k.rung)) && (!k.ok || k.ok(isle)) && (!k.boss || SK().bought.includes('boss')) && !SK().blocked.includes(k.id);

function build(k: Kind, isle: string): Job {
  const r = rankNow(), t = tierOfIsle(isle), count = Math.round(k.n[0] + (k.n[1] - k.n[0]) * Math.min(1, r / 4 + Math.random() * 0.25));
  // Worth about as much xp as the work itself, so a job doubles what its work teaches.
  const mult = [1, 1, 2.2, 2.9, 3.7, 4.8][t];
  return { id: `${k.id}@${isle}`, skill: k.skill, what: k.what(isle), count, n: 0, text: k.text(count, isle), rank: r, xp: Math.round(k.xp * mult * count * 0.9), marks: Math.round(RANKS[r].marks * (k.boss ? 2.2 : 1)) };
}
/** What one board is offering. It holds still for the day, or until one of its jobs is done. */
const boards = new Map<string, { jobs: Job[]; n: number }>();
export function offers(court: string, isle: string, skill: SkillId, reached: readonly string[]): Job[] {
  const n = SK().n.job ?? 0, b = boards.get(court);
  if (b && b.n === n) return b.jobs;
  const isles = ISLE_IDS.filter((i) => i === isle || reached.includes(i)), all = KINDS.filter((k) => open(k, isle)), own = all.filter((k) => k.skill === skill), hunts = all.filter((k) => k.skill === 'hunting'), jobs: Job[] = [];
  const take = (pool: readonly Kind[], where: string): void => {
    const left = pool.filter((k) => !jobs.some((j) => j.id.split('@')[0] === k.id) && open(k, where));
    if (left.length) jobs.push(build(left[Math.floor(Math.random() * left.length)], where));
  };
  take(own, isle); take(hunts, isle); take(all.filter((k) => k.skill !== skill && k.skill !== 'hunting'), isles[Math.floor(Math.random() * isles.length)]);
  boards.set(court, { jobs, n });
  return jobs;
}
export function takeJob(j: Job): boolean { const s = SK(); if (s.job) return false; s.job = { ...j }; keep(); return true; }
/** Given up: the run of jobs is broken. */
export function dropJob(): void { const s = SK(); s.job = null; s.streak = 0; keep(); }
export function blockJob(kind: string): boolean { const s = SK(); if (s.blocked.length >= blocksOpen() || s.blocked.includes(kind)) return false; s.blocked.push(kind); if (s.job?.id.startsWith(`${kind}@`)) s.job = null; keep(); return true; }
export function unblock(kind: string): void { const s = SK(); s.blocked = s.blocked.filter((x) => x !== kind); keep(); }
export const kindName = (id: string): string => ({ hunt: 'Fights', prince: 'Princes', dig: 'Ore', metal: 'Metal', vein: 'Veins', eater: 'Ore Eaters', glutton: 'Gluttons', fish: 'Fish', grade: 'Fine fish', snatch: 'Snatchers', gorge: 'Gorgers', crop: 'Harvests', grub: 'Grubs', giant: 'Giants', queen: 'Grub Queens', wreck: 'Wrecks', cargo: 'Cargo', current: 'Currents', gulp: 'Gulpers', levi: 'Leviathans', brew: 'Potions', make: 'Crafts' } as Record<string, string>)[id] ?? id;
export const blocksOpen = (): number => SK().bought.filter((x) => x.startsWith('block')).length;

hearDeeds((what, n) => {
  const s = SK(), j = s.job;
  if (!j || j.what !== what) return [];
  j.n = Math.min(j.count, j.n + n);
  if (j.n < j.count) return [`Job: ${j.n} of ${j.count}`];
  s.job = null;
  s.streak++;
  const k = jobKind(j.id), marks = Math.round(j.marks * streakPay(s.streak) * (ladderDone(j.id.split('@')[1], 'hard') ? 1.5 : 1));
  s.marks += marks;
  // A hunt teaches nothing by itself, so it pays its xp to whichever skill is furthest behind.
  const skill = j.skill === 'hunting' ? behind() : j.skill, xp = j.skill === 'hunting' ? Math.round((k?.boss ? 1.6 : 1) * (60 + (xpFor(level(skill) + 1) - xpFor(level(skill))) * 0.25)) : j.xp;
  gain(skill, xp);
  keep();
  return [`Job done: ${marks} Marks${s.streak > 1 ? ` (${s.streak} in a row)` : ''}, ${xp} ${skillDef(skill).name} xp`, ...deed('job')];
});
const behind = (): SkillId => (['mining', 'fishing', 'gardening', 'seafaring', 'crafting'] as SkillId[]).reduce((a, b) => (SK().xp[b] < SK().xp[a] ? b : a));

/** What Marks buy, besides the focuses. */
export const MARK_GOODS: readonly { id: string; name: string; price: number; text: string; gives?: string[] }[] = [
  { id: 'boss', name: 'Boss jobs', price: 20, text: 'Princes, Gluttons, Gorgers, Grub Queens and Leviathans join the boards. They pay more than twice as much.' },
  { id: 'block1', name: 'Block a job', price: 15, text: 'One kind of job you never want to see again.' },
  { id: 'block2', name: 'Block a second', price: 40, text: 'And another.' },
  { id: 'block3', name: 'Block a third', price: 80, text: 'And one more.' },
  { id: 'kegs', name: 'Deep pouch', price: 35, text: 'Four more kegs on every dig.' },
  { id: 'sack', name: 'Bottomless sack', price: 60, text: '10% more of everything you gather, in every skill.' },
  { id: 'crate', name: 'A Rare Item Crate', price: 8, text: 'Again and again.', gives: ['crate:item-rare'] },
  { id: 'heartcoal', name: 'Two Heartcoal', price: 6, text: 'Again and again.', gives: ['good:heartcoal:2'] },
  { id: 'orbs', name: 'Three orbs', price: 10, text: 'Again and again.', gives: ['orbs:3'] },
];
export const owns = (id: string): boolean => SK().bought.includes(id);
export const jobNeeds = (id: string): string => needText(KINDS.find((k) => k.id === id)?.rung ?? '');
