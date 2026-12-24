import type { DungeonBundle } from '../../../../IslesTypes';
import { SLOUGH_AREA } from './area';
import { SLOUGH_FLOOR } from './floor';
import { NYXA_BOSS } from './nyxa';
import { SLOUGH_GIMMICKS, SLOUGH_WARDENS } from './wardens';

/**
 * The Venom Isle's dungeon: the Slough (Matriarch Nyxa's own cast skin, coiled in the deepest mire
 * of the Grave Court), its three wardens and their gimmicks, the warden arena floor (registered
 * under key `slough`), and Matriarch Nyxa Coilborne herself.
 */
export const SLIME_DUNGEON: DungeonBundle = {
  area: SLOUGH_AREA,
  encounters: SLOUGH_WARDENS,
  gimmicks: SLOUGH_GIMMICKS,
  boss: NYXA_BOSS,
  floor: SLOUGH_FLOOR,
};
