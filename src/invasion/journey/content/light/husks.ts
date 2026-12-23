import type { IsleHuskDef } from '../husks';

/** This isle's own dead: `isleHusk('light', id)`. Looks and habits are in `dead.ts`. Numbers only here: HuskVariants loads this file. */
export const LIGHT_HUSKS: Record<string, IsleHuskDef> = {
  clear: { name: 'Bleached One', color: 0xd8f0f8, hpMult: 0.7, speedMult: 1.12, damageMult: 0.95, behavior: 'melee' },
  usher: { name: 'Sun-Usher', color: 0xf0c040, hpMult: 1.15, speedMult: 0.8, damageMult: 0.9, behavior: 'ranged', preferredRange: 260 },
  censor: { name: 'Whitewash Censor', color: 0xf4f0e8, hpMult: 2.2, speedMult: 0.6, damageMult: 1.35, sizeMult: 1.2, behavior: 'melee' },
  herald: { name: 'The Noon Herald', color: 0xffc83a, hpMult: 26, speedMult: 0.72, damageMult: 1.6, sizeMult: 1.7, behavior: 'melee', isBoss: true },
};
