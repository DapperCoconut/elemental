import type { IsleHuskDef } from '../husks';

/** This isle's own dead: `isleHusk('electricity', id)`. Looks and habits are in `dead.ts`. Numbers only here: HuskVariants loads this file. */
export const ELECTRICITY_HUSKS: Record<string, IsleHuskDef> = {
  reader: { name: 'Meter Reader', color: 0x8a90a8, hpMult: 1.15, speedMult: 0.78, damageMult: 1, behavior: 'melee' },
  lineman: { name: 'Lineman', color: 0xe8b43a, hpMult: 1.2, speedMult: 0.82, damageMult: 1, behavior: 'ranged', preferredRange: 240 },
  earthed: { name: 'One of the Earthed', color: 0xc87848, hpMult: 0.8, speedMult: 1.05, damageMult: 1.1, behavior: 'melee' },
  keeper: { name: 'The Goalkeeper', color: 0xe05048, hpMult: 3.2, speedMult: 1.45, damageMult: 1.2, sizeMult: 1.3, behavior: 'melee' },
  foreman: { name: 'The Foreman', color: 0xffb84a, hpMult: 52, speedMult: 0.8, damageMult: 1.6, sizeMult: 1.7, behavior: 'melee', isBoss: true },
};
