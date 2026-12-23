import type { IsleHuskDef } from '../husks';

/** This isle's own dead: `isleHusk('life', id)`. Looks and habits are in `dead.ts`. Numbers only here: HuskVariants loads this file. */
export const LIFE_HUSKS: Record<string, IsleHuskDef> = {
  burr: { name: 'Burr', color: 0x7a8a3a, hpMult: 0.5, speedMult: 1.5, damageMult: 0.6, sizeMult: 0.82, behavior: 'melee' },
  gardener: { name: 'Under-Gardener', color: 0x6a8a5a, hpMult: 2, speedMult: 0.7, damageMult: 1.2, sizeMult: 1.2, behavior: 'melee' },
  hound: { name: 'Thornhound', color: 0x5a4a3a, hpMult: 1.4, speedMult: 1.36, damageMult: 0.6, sizeMult: 1.05, behavior: 'melee' },
  briar: { name: 'Old Mother Briar', color: 0x4a6a2a, hpMult: 42, speedMult: 0.72, damageMult: 1.5, sizeMult: 1.75, behavior: 'melee', isBoss: true },
};
