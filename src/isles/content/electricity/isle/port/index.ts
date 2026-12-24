import type { PortBundle } from '../../../../IslesTypes';
import { TERMINUS_AREA } from './terminus';
import { TERMINUS_FLOOR } from './floor';
import { TERMINUS_QUESTS } from './quests';
import { WREN } from './wanderer';

/**
 * Voltreach's port content: Terminus (the harbour where the great undersea cable comes ashore, and
 * where every Outer Sea crossing lands), its five quests and Wren Filament the last lamplighter, plus
 * the arena floor every Terminus quest duel is fought on (registered by the engine under the key
 * `terminus`; those duel foes carry `court: 'terminus'`). What Sockets & Sundries and the angler at
 * Varnish & Line hold is worked out in `content/stores.ts`.
 */
export const ELECTRICITY_PORT: PortBundle = {
  area: TERMINUS_AREA,
  wanderer: WREN,
  quests: TERMINUS_QUESTS,
  floor: TERMINUS_FLOOR,
};
