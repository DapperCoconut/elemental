import type { IsleHuskDef } from '../husks';

/** This isle's own dead: `isleHusk('sound', id)`. Looks and habits are in `dead.ts`. Numbers only here: HuskVariants loads this file. */
export const SOUND_HUSKS: Record<string, IsleHuskDef> = {
  shusher: { name: 'Shusher', color: 0x6a5a78, hpMult: 1.9, speedMult: 0.62, damageMult: 1.3, sizeMult: 1.14, behavior: 'melee' },
  oompah: { name: 'Oompah', color: 0xc89a3a, hpMult: 1.6, speedMult: 0.7, damageMult: 1.1, sizeMult: 1.12, behavior: 'melee' },
  soprano: { name: 'Second Soprano', color: 0xe8d8f0, hpMult: 0.6, speedMult: 1.12, damageMult: 0.9, sizeMult: 0.9, behavior: 'melee' },
  conductor: { name: 'The Conductor', color: 0x8a2a3a, hpMult: 26, speedMult: 0.86, damageMult: 1.6, sizeMult: 1.6, behavior: 'melee', isBoss: true },
};
