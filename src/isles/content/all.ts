import type { IsleBundle } from '../IslesTypes';
import { FIRE_ISLE } from './fire';
import { WATER_ISLE } from './water';
import { LIFE_ISLE } from './life';
import { AIR_ISLE } from './air';
import { EARTH_ISLE } from './earth';
import { ELECTRICITY_ISLE } from './electricity';
import { SLIME_ISLE } from './slime';
import { FATE_ISLE } from './fate';
import { SOUND_ISLE } from './sound';
import { LIGHT_ISLE } from './light';
import { PINNACLE_ISLE } from './pinnacle';
import { METEOR_BUNDLE } from './meteor';
import { RIOT_GIMMICKS } from './unrest/riot';
import { LEADER_GIMMICKS } from './unrest/ringleader';

/**
 * Everything the isles are made of: about half the game's code. Nothing may import this but `loadIsles()` in
 * `IslesLoad`, which fetches it as a file of its own the first time a screen needs the isles.
 */
export const BUNDLES: IsleBundle[] = [
  FIRE_ISLE, WATER_ISLE, LIFE_ISLE, AIR_ISLE, EARTH_ISLE, ELECTRICITY_ISLE, SLIME_ISLE, FATE_ISLE, SOUND_ISLE, LIGHT_ISLE,
  PINNACLE_ISLE,
];
export { PINNACLE_ISLE, METEOR_BUNDLE };
/** The unrest's street-fight rules. */
export const UNREST_GIMMICKS = [...RIOT_GIMMICKS, ...LEADER_GIMMICKS];
