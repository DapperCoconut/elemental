import { keep, SK } from '../../skills/Skills';
import { allAreas, allCourts, isleOf } from '../IslesRegistry';
import * as Save from '../IslesSave';

/** A save from before the skills: what it had already freed and beaten counts on the checklists too. Counts only ever go up. */
export function creditOld(): void {
  const s = Save.S(), n = SK().n, want: Record<string, number> = {};
  const add = (what: string, isle: string | null | undefined): void => { want[what] = (want[what] ?? 0) + 1; if (isle) want[`${what}@${isle}`] = (want[`${what}@${isle}`] ?? 0) + 1; };
  for (const c of allCourts()) {
    const isle = isleOf(c.area);
    if (Save.hasFlag(`freed-${c.id}`) || s.princes.includes(c.prince.id)) { add('freecourt', isle); add('prince', isle); add('slain', isle); }
    for (const e of c.encounters) if (s.encounters.includes(e.id)) add('slain', isle);
  }
  for (const a of allAreas()) for (const p of a.pois) if (p.kind === 'monarch' && s.monarchs.includes(p.id)) add('monarch', isleOf(a.id));
  let up = false;
  for (const [k, v] of Object.entries(want)) if ((n[k] ?? 0) < v) { n[k] = v; up = true; }
  if (up) keep();
}
