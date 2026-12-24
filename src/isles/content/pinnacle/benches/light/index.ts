import type { PinnacleTierBundle } from '../../../../IslesTypes';
import { LIGHT_BENCH_AREA } from './area';
import { LIGHT_BENCH_INTRO } from './cine';
import { LIGHT_COUNCILORS, LIGHT_DECREES } from './councilors';
import { LIGHT_BENCH_FLOOR } from './floor';

/**
 * The Noon Bench — the tenth bench of the Obsidian Pinnacle, directly under the throne hall,
 * where Solmara's Endless Noon was written. Its room (with the Ceiling Seam), its six councilors
 * and their decrees, the fighting floor and the arrival cinematic.
 */
export const PIN_LIGHT: PinnacleTierBundle = {
  area: LIGHT_BENCH_AREA,
  encounters: LIGHT_COUNCILORS,
  gimmicks: LIGHT_DECREES,
  floor: LIGHT_BENCH_FLOOR,
  cutscenes: [LIGHT_BENCH_INTRO],
};
