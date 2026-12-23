import type { HuskVariantDef } from '../../HuskVariants';
import { WATER_HUSKS } from './water/husks';
import { LIFE_HUSKS } from './life/husks';
import { AIR_HUSKS } from './air/husks';
import { EARTH_HUSKS } from './earth/husks';
import { ELECTRICITY_HUSKS } from './electricity/husks';
import { SLIME_HUSKS } from './slime/husks';
import { FATE_HUSKS } from './fate/husks';
import { SOUND_HUSKS } from './sound/husks';
import { LIGHT_HUSKS } from './light/husks';

/** An isle's own husk, in numbers. 1 is an ordinary one; a boss is around `hpMult` 38, `isBoss`, `sizeMult` 1.7. Melee, ranged and charger all find their own way about. */
export type IsleHuskDef = Omit<Partial<HuskVariantDef>, 'id'> & { name: string; color: number };

/** Every isle's own dead. HuskVariants turns these into variants called `jrn-<isle>-<id>`, so nothing here may import the game. */
export const ISLE_HUSK_DEFS: Record<string, Record<string, IsleHuskDef>> = {
  water: WATER_HUSKS,
  life: LIFE_HUSKS,
  air: AIR_HUSKS,
  earth: EARTH_HUSKS,
  electricity: ELECTRICITY_HUSKS,
  slime: SLIME_HUSKS,
  fate: FATE_HUSKS,
  sound: SOUND_HUSKS,
  light: LIGHT_HUSKS,
};
