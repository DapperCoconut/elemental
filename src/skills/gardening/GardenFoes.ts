import type { EncounterDef, NpcLook } from '../../isles/IslesTypes';
import { GARDENS } from './Gardens';

/** Who fights over a garden: the Grub Queen of each court, and whoever lives on the leaves of a beanstalk. Each keeps to a rule of a court on the isles. */

interface Foe { id: string; name: string; foe: string; el: string; gimmick: string; look: NpcLook }
export const grubQueenId = (court: string): string => `trade-grubqueen-${court}`;

const QUEEN: Record<string, [name: string, el: string, gimmick: string, color: number]> = {
  hearth: ['Queen Cinderbelly', 'harvest', 'hearth-ember-tithe', 0xe08a5a], candlewick: ['Queen Dripping', 'wax', 'candlewick-drip', 0xf0c86a], inkwell: ['Queen Blot', 'slime', 'inkwell-wet-ink', 0x6a6ad8],
  bloom: ['Queen Nectarine', 'growth', 'bloom-pollen-count', 0xf0a0c0], spore: ['Queen Mildew', 'spore', 'spore-puffball', 0xb0a0c0], slumber: ['Queen Featherbed', 'life', 'galeward-updraft', 0xd0c0f0], fable: ['Queen Happily Ever', 'joviality', 'libretto-origami', 0xb0e07a],
  potter: ['Queen Terracotta', 'harvest', 'potter-slip-cast', 0xd8906a], halflife: ['Queen Glowbelly', 'growth', 'halflife-mutation', 0xb0ff7a], bounce: ['Queen Boing', 'goo', 'bounce-superball', 0xff9a8a],
  fang: ['Queen Gristle', 'nature', 'fang-snake-pit', 0xa0d05a], grave: ['Queen Underneath', 'spore', 'grave-open-graves', 0x9ab0a8], clockwork: ['Queen Ticktock', 'harvest', 'clockwork-pendulum', 0xd8b06a], mind: ['Queen Foregone', 'growth', 'mind-swap', 0xe8a0d0],
  cathedral: ['Queen Vesper', 'harvest', 'cathedral-candle-vigil', 0xc0b8e8], libretto: ['Queen Bookworm', 'nature', 'libretto-prompter', 0xf0dca0], noon: ['Queen Sundried', 'life', 'noon-burning-glass', 0xffc06a], mural: ['Queen Chartreuse', 'goo', 'mural-colour-wheel', 0xc8f04a],
};
const LEAF: readonly Foe[] = [
  { id: 'trade-leaf-0', name: 'The First Leaf', foe: 'Jack, Retired', el: 'nature', gimmick: 'bloom-graft', look: { body: 0xe0b080, accent: 0x6a9a4a, hat: 'straw' } },
  { id: 'trade-leaf-1', name: 'A Leaf in the Wind', foe: 'The Goose', el: 'air', gimmick: 'galeward-updraft', look: { body: 0xfff8e8, accent: 0xffb03a } },
  { id: 'trade-leaf-2', name: 'Half Way', foe: 'A Very Large Ladybird', el: 'life', gimmick: 'bloom-topiary', look: { body: 0xe03a3a, accent: 0x1a1a1a } },
  { id: 'trade-leaf-3', name: 'Above the Birds', foe: 'The Singing Harp', el: 'joviality', gimmick: 'cathedral-bell-choir', look: { body: 0xffd86a, accent: 0xffffff } },
  { id: 'trade-leaf-4', name: 'In the Cloud', foe: 'The Giant\'s Wife', el: 'harvest', gimmick: 'heartwood-leaf-fall', look: { body: 0xd8a0b0, accent: 0x7a4a8a } },
  { id: 'trade-leaf-5', name: 'The Top', foe: 'The Giant, Sitting Down', el: 'growth', gimmick: 'stonehold-landslide', look: { body: 0xa8b080, accent: 0x6a4a2a, hat: 'crown' } },
];
/** Who is on this leaf. The last is always the last, however few there are. */
export function leafFoe(tier: number, leaf: number): { id: string; el: string; d: number } {
  const top = Math.max(3, 1 + tier), f = LEAF[leaf >= top ? LEAF.length - 1 : Math.min(LEAF.length - 2, leaf - 1)];
  return { id: f.id, el: f.el, d: Math.min(4, Math.max(1, tier - 1 + (leaf >= top ? 1 : 0))) };
}
const foe = (id: string, court: string, name: string, foeName: string, el: string, d: number, hp: number, gimmick: string, coins: number, look: NpcLook): EncounterDef => ({ id, court, name, foeName, foeElement: el, difficulty: d, hpMult: hp, gimmick, at: { x: 0, y: 0 }, look, challenge: [], beaten: [], coins });
export const GARDEN_FOES: readonly EncounterDef[] = [
  ...Object.keys(GARDENS).map((c) => { const [n, el, gim, col] = QUEEN[c]; return foe(grubQueenId(c), c, 'A Harvest in Her', n, el, 3, 1.1, gim, 60, { body: col, accent: 0xffc83a, hat: 'crown' }); }),
  ...LEAF.map((l, i) => foe(l.id, 'fable', l.name, l.foe, l.el, 2, 0.75 + i * 0.07, l.gimmick, 20, l.look)),
];
