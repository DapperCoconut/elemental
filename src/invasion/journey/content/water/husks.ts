import type { IsleHuskDef } from '../husks';

/** This isle's own dead: `isleHusk('water', id)`. Looks and habits are in `dead.ts`. Numbers only here: HuskVariants loads this file. */
export const WATER_HUSKS: Record<string, IsleHuskDef> = {
  diver: { name: 'Drowned Diver', color: 0xc89040, hpMult: 2.1, speedMult: 0.62, damageMult: 1.35, sizeMult: 1.16, behavior: 'melee' },
  wrecker: { name: 'Wrecker', color: 0x4a6a80, hpMult: 0.9, speedMult: 0.95, damageMult: 1.1, behavior: 'ranged', preferredRange: 250 },
  jaw: { name: 'The Lanternjaw', color: 0x2a5a6a, hpMult: 26, speedMult: 0.74, damageMult: 1.7, sizeMult: 1.75, behavior: 'melee', isBoss: true },
};
