import { keep, SK } from './Skills';

/**
 * Things done, counted. Every skill reports through `deed`: jobs, checklists, the museum and the courts' quests all listen here,
 * and none of them needs the skill to know it exists.
 *
 * The names, which `.check-skills.mjs` holds both ends to. Everything done on an isle passes that isle.
 * Mining: `mined` and `mined:<mat>` (n), `floor:<mine>`, `guard:<mine>:<floor>`, `vein`, `eater`, `glutton`, `blast3` (three ore in a keg), `room`.
 * Fishing: `fish`, `fish:<id>`, `caught:<water>`, `grade:<silver|gold|diamond>` (that or better), `snatcher`, `gorger`, `legend`, `chain` (a full one), `trap`, `fishfight`, `freed`.
 * Gardening: `harvest`, `harvest:<plant>`, `giant`, `cross`, `grub`, `grubqueen`, `bees`, `stoke`, `comb`, `queen`, `fed`, `prismatic`, `order`, `garden:<court>` (been there).
 * Seafaring: `current`, `wreck`, `gulper`, `leviathan`, `cargo`, `race`, `chart`, `smuggle`, `island`, `netted`.
 * Crafting: `craft`, `craft:<tab>`, `craft:<what>`. Hunting: `slain` (any foe of the isles), `prince`. Jobs: `job`.
 */

export type Listener = (what: string, n: number) => string[];
const ears: Listener[] = [];
/** Called once each, at load, by whatever wants to hear. */
export function hearDeeds(f: Listener): void { ears.push(f); }

export const deedCount = (what: string): number => SK().n[what] ?? 0;
/** Something was done, `n` times. `isle`: where, and it is counted there as well, as `<what>@<isle>`. Returns what to say. */
export function deed(what: string, n = 1, isle?: string): string[] {
  if (n <= 0) return [];
  const s = SK(), out: string[] = [];
  for (const w of isle ? [what, `${what}@${isle}`] : [what]) {
    s.n[w] = (s.n[w] ?? 0) + n;
    for (const f of ears) out.push(...f(w, n));
  }
  keep();
  return out;
}
