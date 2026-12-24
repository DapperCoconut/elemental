import type {
  AreaDef, ArenaFloor, QuestDef, WandererDef,
} from '../../../../IslesTypes';
import { BRINEHOLLOW_AREA } from './brinehollow';
import { BRINEHOLLOW_FLOOR } from './floor';
import { BRINEHOLLOW_QUESTS } from './quests';
import { ODO } from './wanderer';

/**
 * The Drowned Reach's port content: Brinehollow (the harbour every voyage lands at), its five
 * quests and Odo Fathomsby the wanderer — plus the arena floor every Brinehollow quest duel is
 * fought on (registered by the engine under the key `brinehollow`; those duel foes carry
 * `court: 'brinehollow'`).
 */
export const WATER_PORT: {
  area: AreaDef;
  wanderer: WandererDef;
  quests: QuestDef[];
  floor: ArenaFloor;
} = {
  area: BRINEHOLLOW_AREA,
  wanderer: ODO,
  quests: BRINEHOLLOW_QUESTS,
  floor: BRINEHOLLOW_FLOOR,
};
