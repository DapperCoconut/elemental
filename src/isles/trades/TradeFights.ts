import { GARDEN_FOES } from '../../skills/gardening/GardenFoes';
import type { EncounterDef, NpcLook } from '../IslesTypes';

/** What rules a hive, and everybody the gardens put in your way (`GardenFoes.ts`). It fights as an element, under a rule borrowed from the court it lives in. */
const foe = (o: { id: string; court: string; name: string; foeName: string; el: string; d: number; hp: number; gimmick: string; coins: number; look: NpcLook }): EncounterDef => ({
  id: o.id, court: o.court, name: o.name, foeName: o.foeName, foeElement: o.el, difficulty: o.d, hpMult: o.hp, gimmick: o.gimmick, at: { x: 0, y: 0 }, look: o.look, challenge: [], beaten: [], coins: o.coins,
});

export const queenId = (court: string): string => `trade-queen-${court}`;

export const TRADE_FOES: readonly EncounterDef[] = [
  foe({ id: queenId('candlewick'), court: 'candlewick', name: 'Royal Temper', foeName: 'The Skep Queen', el: 'wax', d: 3, hp: 0.9, gimmick: 'candlewick-hive', coins: 45, look: { body: 0xf0b83a, accent: 0x2a1a0a, hat: 'crown', traits: ['brand'] } }),
  ...GARDEN_FOES,
];
