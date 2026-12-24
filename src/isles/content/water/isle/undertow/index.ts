import type { ArenaFloor, AreaDef, EncounterDef, GimmickDef, } from '../../../../IslesTypes';
import type { WorldBossDef } from '../../../../../boss/framework/BossDefs';
import { UNDERTOW_AREA } from './area';
import { UNDERTOW_FLOOR } from './floor';
import { MARESA_BOSS } from './maresa';
import { UNDERTOW_GIMMICKS, UNDERTOW_WARDENS } from './wardens';

/**
 * The Water Isle's dungeon: the Undertow (Queen Maresa's drowned palace), its three wardens and
 * their gimmicks, the warden arena floor (registered under key `undertow`) and
 * Queen Maresa Undertow herself.
 */
export const WATER_DUNGEON: {
  area: AreaDef;
  encounters: EncounterDef[];
  gimmicks: GimmickDef[];
  boss: WorldBossDef;
  floor: ArenaFloor;
} = {
  area: UNDERTOW_AREA,
  encounters: UNDERTOW_WARDENS,
  gimmicks: UNDERTOW_GIMMICKS,
  boss: MARESA_BOSS,
  floor: UNDERTOW_FLOOR,
};
