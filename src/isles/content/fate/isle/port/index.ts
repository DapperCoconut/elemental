import type { PortBundle } from '../../../../IslesTypes';
import { TOSSWATER_AREA } from './tosswater';
import { TOSSWATER_FLOOR } from './floor';
import { TOSSWATER_QUESTS } from './quests';
import { MARLO } from './wanderer';

/**
 * Lotterhaven's port content: Tosswater (the harbour of the Draw that every Outer Sea crossing
 * lands at), its five quests, Marlo Fairshake the wanderer and her magpie Tuppence — plus the arena floor every
 * Tosswater quest duel is fought on (registered by the engine under the key `tosswater`; those duel
 * foes carry `court: 'tosswater'`).
 */
export const FATE_PORT: PortBundle = {
  area: TOSSWATER_AREA,
  wanderer: MARLO,
  quests: TOSSWATER_QUESTS,
  floor: TOSSWATER_FLOOR,
};
