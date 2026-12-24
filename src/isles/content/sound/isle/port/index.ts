import type { PortBundle } from '../../../../IslesTypes';
import { CARILLON_AREA } from './carillon';
import { CARILLON_FLOOR } from './floor';
import { CARILLON_QUESTS } from './quests';
import { LARK } from './wanderer';

/**
 * Choirholm's port content: Carillon Quay (the harbour of bells that every crossing lands at), its
 * five quests, Lark Halloway the wanderer (and Patter, who speaks for her), the store, Abel Fathom
 * the angler and the Rising Loaf — plus the arena floor every Carillon quest duel is fought on (registered by the engine under the key `carillon`; those duel foes carry
 * `court: 'carillon'`).
 */
export const SOUND_PORT: PortBundle = {
  area: CARILLON_AREA,
  wanderer: LARK,
  quests: CARILLON_QUESTS,
  floor: CARILLON_FLOOR,
};
