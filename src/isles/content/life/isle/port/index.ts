import type {
  AreaDef, ArenaFloor, QuestDef, WandererDef,
} from '../../../../IslesTypes';
import { MOSSGATE_AREA } from './mossgate';
import { MOSSGATE_FLOOR } from './floor';
import { MOSSGATE_QUESTS } from './quests';
import { WENDELINE } from './wanderer';

/**
 * Thornwild's port content: Mossgate (the harbour in the Fallen Elder that every crossing lands at),
 * its five quests and Wendeline Burrows the wanderer — plus the arena floor every Mossgate quest duel
 * is fought on (registered by the engine under the key `mossgate`; those duel foes carry `court: 'mossgate'`).
 */
export const LIFE_PORT: {
  area: AreaDef;
  wanderer: WandererDef;
  quests: QuestDef[];
  floor: ArenaFloor;
} = {
  area: MOSSGATE_AREA,
  wanderer: WENDELINE,
  quests: MOSSGATE_QUESTS,
  floor: MOSSGATE_FLOOR,
};
