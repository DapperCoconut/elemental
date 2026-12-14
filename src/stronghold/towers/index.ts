import type { TowerDef } from '../StrongholdTypes';
import { BASE_TOWERS } from './base';
import { BATCH2_TOWERS } from './batch2';
import { BATCH3_TOWERS } from './batch3';
import { BATCH4_TOWERS } from './batch4';
import { BATCH5_TOWERS } from './batch5';
import { BATCH6_TOWERS } from './batch6';
import { BATCH7_TOWERS } from './batch7';
import { BATCH8_TOWERS } from './batch8';
import { ARCANA_TOWERS } from './arcana';
import { VOID_TOWERS } from './void';
import { CORROSION_TOWERS } from './corrosion';
import { ECLIPSE_TOWERS } from './eclipse';
import { COPPER_TOWERS } from './copper';
import { GLASS_TOWERS } from './glass';
import { ATOM_TOWERS } from './atom';
import { MIRROR_TOWERS } from './mirror';
import { CODE_TOWERS } from './code';
import { SIGNAL_TOWERS } from './signal';
import { MERCURY_TOWERS } from './mercury';
import { ECONOMY_TOWERS } from './economy';
import { SUGAR_TOWERS } from './sugar';
import { ADRENALINE_TOWERS } from './adrenaline';
import { FORSAKE_TOWERS } from './forsake';
import { ALKALINE_TOWERS } from './alkaline';
import { HARVEST_TOWERS } from './harvest';
import { IMMORTALITY_TOWERS } from './immortality';

/** Every element's tower, keyed by element id. Pure data — no Phaser — so checks can bundle it. */
export const TOWER_DEFS: Record<string, TowerDef> = {
  ...BASE_TOWERS, ...BATCH2_TOWERS, ...BATCH3_TOWERS, ...BATCH4_TOWERS, ...BATCH5_TOWERS, ...BATCH6_TOWERS, ...BATCH7_TOWERS, ...BATCH8_TOWERS, ...ARCANA_TOWERS, ...VOID_TOWERS, ...CORROSION_TOWERS, ...ECLIPSE_TOWERS, ...COPPER_TOWERS, ...GLASS_TOWERS, ...ATOM_TOWERS, ...MIRROR_TOWERS, ...CODE_TOWERS, ...SIGNAL_TOWERS, ...MERCURY_TOWERS, ...ECONOMY_TOWERS, ...HARVEST_TOWERS, ...IMMORTALITY_TOWERS, ...SUGAR_TOWERS, ...FORSAKE_TOWERS, ...ALKALINE_TOWERS, ...ADRENALINE_TOWERS,
};
