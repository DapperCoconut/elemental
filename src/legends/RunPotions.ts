import { bottleKey, bottleName, brew, brewLines, Drunk, getPotion, MIXABLE, parseBottle } from '../potions/PotionDefs';
import { mix } from '../ui/Theme';
import type { Rarity } from './LegendsTypes';

/**
 * The potions a legend deals. They are drunk for the whole run and never leave it: nothing from your own bag comes in,
 * and none of these go out. Common ones are single potions, rare ones are mixtures, legendary ones are X-potions.
 */
export interface RunPotion { id: string; name: string; color: number; rarity: Rarity; x: boolean; lines: string[] }

/** A bottle as something already drunk. */
export function asDrunk(key: string): Drunk | null {
  const b = parseBottle(key);
  return b && { parts: b.parts, left: 1, ...(b.size === 'x' ? { x: true } : {}) };
}

function make(parts: string[], x: boolean, rarity: Rarity): RunPotion {
  const id = bottleKey(parts, x ? 'x' : 'b'), first = getPotion(parts[0])!.color;
  // Charge and Harmony work on everything else you have, so what they do is told rather than added up.
  const lines = parts.some((p) => !MIXABLE.includes(p)) ? parts.map((p) => TOLD[p][x ? 1 : 0]) : brewLines(brew([asDrunk(id)!], Infinity));
  return { id, name: bottleName(id).replace(/^Basic /, ''), color: parts[1] ? mix(first, getPotion(parts[1])!.color, 0.5) : first, rarity, x, lines };
}
const TOLD: Record<string, [string, string]> = {
  charge: ['Your other potions are 25% stronger', 'Your other potions are 60% stronger'],
  harmony: ['Every charm you wear is 10% stronger', 'Every charm you wear is 25% stronger'],
};

const pairs = MIXABLE.flatMap((a, i) => MIXABLE.slice(i + 1).map((b) => [a, b]));
export const RUN_POTIONS: readonly RunPotion[] = [
  ...MIXABLE.map((p) => make([p], false, 'common')),
  ...pairs.map((p) => make(p, false, 'rare')),
  make(['charge'], false, 'epic'), make(['harmony'], false, 'epic'),
  // A mixture leaning on what goes well with it.
  ...[['burning', 'damage'], ['brawler', 'heal'], ['clock', 'speed'], ['damage', 'brawler']].map((p) => ({ ...make(p, true, 'epic') })),
  ...MIXABLE.map((p) => make([p], true, 'legendary')), make(['charge'], true, 'legendary'), make(['harmony'], true, 'legendary'),
];
const byId = new Map(RUN_POTIONS.map((p) => [p.id, p]));
export const getRunPotion = (id: string): RunPotion | undefined => byId.get(id);
