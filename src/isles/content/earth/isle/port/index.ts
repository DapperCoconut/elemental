import type {
  AreaDef, ArenaFloor, QuestDef, WandererDef,
} from '../../../../IslesTypes';
import { QUARRYMOUTH_AREA } from './quarrymouth';
import { QUARRYMOUTH_FLOOR } from './floor';
import { QUARRYMOUTH_QUESTS } from './quests';
import { GIDEON } from './wanderer';

/**
 * Bedrock Hold's port content: Quarrymouth (the harbour cut into the old quarry face that every
 * crossing lands at), its five quests and Gideon Flint the wanderer — plus the arena floor every
 * Quarrymouth quest duel is fought on (registered by the engine under the key `quarrymouth`; those duel foes carry
 * `court: 'quarrymouth'`).
 */
export const EARTH_PORT: {
  area: AreaDef;
  wanderer: WandererDef;
  quests: QuestDef[];
  floor: ArenaFloor;
} = {
  area: QUARRYMOUTH_AREA,
  wanderer: GIDEON,
  quests: QUARRYMOUTH_QUESTS,
  floor: QUARRYMOUTH_FLOOR,
};
