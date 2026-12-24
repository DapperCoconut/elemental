import type { PortBundle } from '../../../../IslesTypes';
import { STILTHAVEN_AREA } from './stilthaven';
import { STILTHAVEN_FLOOR } from './floor';
import { STILTHAVEN_QUESTS } from './quests';
import { TANSY } from './wanderer';

/**
 * Fangmire's port content: Stilthaven (the stilt harbour at the mire's edge that every crossing lands
 * at), its five quests, Tansy Rue the wanderer, its store, its angler and
 * the Honeyed Fang — plus the arena floor every Stilthaven quest duel is fought on
 * (registered by the engine under the key `stilthaven`; those duel foes carry `court: 'stilthaven'`).
 */
export const SLIME_PORT: PortBundle = {
  area: STILTHAVEN_AREA,
  wanderer: TANSY,
  quests: STILTHAVEN_QUESTS,
  floor: STILTHAVEN_FLOOR,
};
