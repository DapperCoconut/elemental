import type { PinnacleTierBundle } from '../../../../IslesTypes';
import { EARTH_BENCH_AREA } from './area';
import { EARTH_BENCH_COUNCILORS, EARTH_BENCH_DECREES } from './councilors';
import { EARTH_BENCH_FLOOR } from './floor';
import { EARTH_BENCH_INTRO } from './intro';

/**
 * The Stone Bench — fifth bench of the Obsidian Pinnacle, where the Stone Tithe was written: the
 * vault of strata and the Great Scale, its six councilors and their decrees, the weighing-floor
 * they fight on, and the intro cinematic.
 */
export const PIN_EARTH: PinnacleTierBundle = {
  area: EARTH_BENCH_AREA,
  encounters: EARTH_BENCH_COUNCILORS,
  gimmicks: EARTH_BENCH_DECREES,
  floor: EARTH_BENCH_FLOOR,
  cutscenes: [EARTH_BENCH_INTRO],
};
