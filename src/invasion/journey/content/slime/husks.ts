import type { IsleHuskDef } from '../husks';

/** This isle's own dead: `isleHusk('slime', id)`. Looks and habits are in `dead.ts`. Numbers only here: HuskVariants loads this file. */
export const SLIME_HUSKS: Record<string, IsleHuskDef> = {
  hatchling: { name: 'Hatchling', color: 0x8ab83a, hpMult: 0.36, speedMult: 1.75, damageMult: 0.55, sizeMult: 0.78, behavior: 'melee' },
  greyling: { name: 'Greyling', color: 0x9aa8a0, hpMult: 1, speedMult: 0.8, damageMult: 0.9, behavior: 'ranged', preferredRange: 230 },
  turnkey: { name: 'The Turnkey', color: 0x6a5a7a, hpMult: 2.2, speedMult: 0.66, damageMult: 1.4, sizeMult: 1.2, behavior: 'melee' },
  hollow: { name: 'Hollow', color: 0xc8c49a, hpMult: 1.1, speedMult: 1.1, damageMult: 1, sizeMult: 1.05, behavior: 'melee' },
  mother: { name: 'The Moult-Mother', color: 0x2a7a52, hpMult: 26, speedMult: 0.72, damageMult: 1.7, sizeMult: 1.75, behavior: 'melee', isBoss: true },
};
