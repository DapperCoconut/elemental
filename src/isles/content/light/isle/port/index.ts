import type { PortBundle } from '../../../../IslesTypes';
import { MERIDIAN_AREA } from './meridian';
import { MERIDIAN_FLOOR } from './floor';
import { MERIDIAN_QUESTS } from './quests';
import { SABLE } from './wanderer';

/**
 * Solmara's port content: Meridian Quay (the white harbour under the Endless Noon where every Outer Sea
 * crossing to the Light Isle lands), its five quests, Sable Merrow the wanderer and her luna moth
 * Nocturne — plus the
 * arena floor every Meridian quest duel is fought on (registered by the engine under the key
 * `meridian`; those duel foes carry `court: 'meridian'`).
 */
export const LIGHT_PORT: PortBundle = {
  area: MERIDIAN_AREA,
  wanderer: SABLE,
  quests: MERIDIAN_QUESTS,
  floor: MERIDIAN_FLOOR,
};
