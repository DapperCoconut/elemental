import { getArea, isleOf } from '../../isles/IslesRegistry';
import type { Poi, Pt } from '../../isles/IslesTypes';
import { courtSkill } from '../Courts';
import { can, type Rung } from '../Ladders';
import { tierOfIsle } from '../Materials';
import { isCheatMode } from '../../data/Cheats';
import { deedCount } from '../Deeds';
import { GARDENS, type GardenDef } from './Gardens';

/** Where the beds are, which of them stand beside each other, and which lessons have been learned. A bed is `<court>:<n>`, or `<court>:p<n>` for a pot by a workbench. */

export const courtOf = (key: string): string => key.split(':')[0];
export const isPot = (key: string): boolean => /:p\d/.test(key);
export const gardenOf = (court: string): GardenDef | undefined => GARDENS[court];
export const isleOfCourt = (court: string): string => courtSkill(court)?.isle ?? isleOf(court) ?? 'fire';
export const tierOfCourt = (court: string): number => tierOfIsle(isleOfCourt(court));

export interface BedSpot { key: string; at: Pt }
/** As far apart as two beds can be and still be neighbours. Down the page things look closer than they are. */
const NEAR = 168;
const made = new Map<string, BedSpot[]>();

/** The pots that stand by a workbench, unless the map has put them somewhere itself. */
export function potsBeside(pois: readonly Poi[]): { id: string; at: Pt }[] {
  const t = pois.filter((p): p is Extract<Poi, { kind: 'trade' }> => p.kind === 'trade');
  return t.filter((p) => p.id.startsWith('bench:')).slice(0, 1).flatMap((b) => {
    const c = b.id.split(':')[1];
    return [0, 1].filter((i) => !t.some((p) => p.id === `pot:${c}:${i}`)).map((i) => ({ id: `pot:${c}:${i}`, at: { x: b.at.x + (i ? 96 : -96), y: b.at.y + 16 } }));
  });
}
/** Every bed of a court, pots last. */
export function bedsOf(court: string): BedSpot[] {
  const hit = made.get(court);
  if (hit) return hit;
  const pois = getArea(court)?.pois;
  if (!pois) return [];
  const out: BedSpot[] = [];
  for (const p of [...pois.filter((q): q is Extract<Poi, { kind: 'trade' }> => q.kind === 'trade'), ...potsBeside(pois)]) {
    const [type, c, n] = p.id.split(':');
    if (c === court && (type === 'bed' || type === 'pot')) out.push({ key: type === 'pot' ? `${c}:p${n}` : `${c}:${n ?? 0}`, at: p.at });
  }
  out.sort((a, b) => Number(isPot(a.key)) - Number(isPot(b.key)));
  made.set(court, out);
  return out;
}
/** The map was changed under us: tests and late places. */
export const forgetLayout = (): void => made.clear();
export const bedSpot = (key: string): Pt | undefined => bedsOf(courtOf(key)).find((b) => b.key === key)?.at;
export const beside = (a: Pt, b: Pt): boolean => Math.hypot(a.x - b.x, (a.y - b.y) * 1.25) <= NEAR;
/** The beds beside this one. A pot stands alone. */
export function neighbours(key: string): string[] {
  const me = bedSpot(key);
  return !me || isPot(key) ? [] : bedsOf(courtOf(key)).filter((b) => b.key !== key && !isPot(b.key) && beside(me, b.at)).map((b) => b.key);
}

// ── Lessons ────────────────────────────────────────────────────────────

/** You have stood in this garden. */
export const beenTo = (court: string): boolean => isCheatMode() || deedCount(`garden:${court}`) > 0;
const TAUGHT = new Map(Object.values(GARDENS).flatMap((g) => (g.teaches ?? []).map((id) => [id, g.court] as const)));
/** Some things are first learned in one garden, and work everywhere once you have been there. `ok`: the level is there. */
export const learned = (ok: boolean, id: Rung['id']): boolean => ok && (!TAUGHT.has(id) || beenTo(TAUGHT.get(id)!));
export const schoolOf = (id: string): string | undefined => TAUGHT.get(id);
export const potsOpen = (): boolean => learned(can('pots'), 'pots');
