import type { IsleHuskDef } from '../husks';

/** This isle's own dead: `isleHusk('air', id)`. Looks and habits are in `dead.ts`. Numbers only here: HuskVariants loads this file. */
export const AIR_HUSKS: Record<string, IsleHuskDef> = {
  collector: { name: 'Breath Collector', color: 0x5a6aa8, hpMult: 1.3, speedMult: 0.85, damageMult: 1.1, behavior: 'melee' },
  kite: { name: 'Kite-Hauled', color: 0xc8a4b8, hpMult: 0.7, speedMult: 1.2, damageMult: 0.95, sizeMult: 0.92, behavior: 'melee' },
  boots: { name: 'Leadfoot', color: 0x6a7280, hpMult: 2.3, speedMult: 0.55, damageMult: 1.4, sizeMult: 1.2, behavior: 'melee' },
  warden: { name: 'The Squall Warden', color: 0x4a6a9a, hpMult: 26, speedMult: 0.8, damageMult: 1.6, sizeMult: 1.7, behavior: 'melee', isBoss: true },
};
