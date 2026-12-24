import type {
  AreaDef, ArenaFloor, QuestDef, WandererDef,
} from '../../../../IslesTypes';
import { WINDLASS_AREA } from './windlass';
import { WINDLASS_FLOOR } from './floor';
import { WINDLASS_QUESTS } from './quests';
import { BARNABY } from './wanderer';

/**
 * Highspire's port content: Windlass (the cliff harbour at the spire's foot that every crossing
 * lands at), its five quests, Barnaby Tuft the wanderer — plus the arena floor every Windlass quest duel
 * is fought on (registered by the engine under the key `windlass`; those duel foes carry `court: 'windlass'`).
 */
export const AIR_PORT: {
  area: AreaDef;
  wanderer: WandererDef;
  quests: QuestDef[];
  floor: ArenaFloor;
} = {
  area: WINDLASS_AREA,
  wanderer: BARNABY,
  quests: WINDLASS_QUESTS,
  floor: WINDLASS_FLOOR,
};
