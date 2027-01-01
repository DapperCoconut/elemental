import type { EncounterDef, NpcLook } from '../IslesTypes';

/** What guards a mine and what rules a hive. Each fights as an element, under a rule borrowed from the court it lives beneath. */
const foe = (o: { id: string; court: string; name: string; foeName: string; el: string; d: number; hp: number; gimmick: string; coins: number; look: NpcLook }): EncounterDef => ({
  id: o.id, court: o.court, name: o.name, foeName: o.foeName, foeElement: o.el, difficulty: o.d, hpMult: o.hp, gimmick: o.gimmick, at: { x: 0, y: 0 }, look: o.look, challenge: [], beaten: [], coins: o.coins,
});

/** Floors that somebody is waiting on the ladder of. */
export const GUARD_FLOORS = [3, 6];
export const LAST_FLOOR = 6;
export const guardId = (site: string, floor: number): string => `trade-${site}-${floor}`;
export const queenId = (court: string): string => `trade-queen-${court}`;

export const TRADE_FOES: readonly EncounterDef[] = [
  foe({ id: guardId('boilerworks', 3), court: 'boilerworks', name: 'Down Tools', foeName: 'Old Thumper', el: 'steel', d: 2, hp: 0.9, gimmick: 'boilerworks-piston-press', coins: 50, look: { body: 0x8a8a94, accent: 0x3a3a40, hat: 'helmet', traits: ['tool'] } }),
  foe({ id: guardId('boilerworks', 6), court: 'boilerworks', name: 'The First Boiler', foeName: 'The Deep Fire', el: 'magma', d: 3, hp: 1.15, gimmick: 'boilerworks-overpressure', coins: 110, look: { body: 0x5a2a1a, accent: 0xff6a2a, traits: ['brand'] } }),
  foe({ id: guardId('powder', 3), court: 'powder', name: 'Mind the Kegs', foeName: 'Sapper Nobody', el: 'stone', d: 2, hp: 0.9, gimmick: 'powder-kegs', coins: 50, look: { body: 0x9a8a78, accent: 0x4a3a2a, hat: 'helmet', traits: ['lantern'] } }),
  foe({ id: guardId('powder', 6), court: 'powder', name: 'The Last Charge', foeName: 'The Lodekeeper', el: 'flint', d: 3, hp: 1.15, gimmick: 'powder-mines', coins: 110, look: { body: 0x3a3438, accent: 0xffc04a, hat: 'hood', traits: ['lantern', 'mask'] } }),
  foe({ id: queenId('candlewick'), court: 'candlewick', name: 'Royal Temper', foeName: 'The Skep Queen', el: 'wax', d: 3, hp: 0.9, gimmick: 'candlewick-hive', coins: 45, look: { body: 0xf0b83a, accent: 0x2a1a0a, hat: 'crown', traits: ['brand'] } }),
];
