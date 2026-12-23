import type { IsleHuskDef } from '../husks';

/** This isle's own dead: `isleHusk('earth', id)`. Looks and habits are in `dead.ts`. Numbers only here: HuskVariants loads this file. */
export const EARTH_HUSKS: Record<string, IsleHuskDef> = {
  bearer: { name: 'Tithe-Bearer', color: 0x9a8c78, hpMult: 2.2, speedMult: 0.55, damageMult: 1.45, sizeMult: 1.22, behavior: 'melee' },
  knocker: { name: 'Knocker', color: 0xb89a6a, hpMult: 0.75, speedMult: 0.85, damageMult: 0.7, sizeMult: 0.86, behavior: 'melee' },
  mole: { name: 'Underminer', color: 0x6a4a34, hpMult: 1, speedMult: 0.95, damageMult: 1.2, behavior: 'melee' },
  sexton: { name: 'The Sexton', color: 0x3a3440, hpMult: 26, speedMult: 0.7, damageMult: 1.6, sizeMult: 1.7, behavior: 'melee', isBoss: true },
};
