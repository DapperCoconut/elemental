import type { IsleHuskDef } from '../husks';

/** This isle's own dead: `isleHusk('fate', id)`. Looks and habits are in `dead.ts`. Numbers only here: HuskVariants loads this file. */
export const FATE_HUSKS: Record<string, IsleHuskDef> = {
  croupier: { name: 'Busted Croupier', color: 0x7a1a2a, hpMult: 1.15, speedMult: 0.86, damageMult: 1, sizeMult: 1.06, behavior: 'melee' },
  debtor: { name: 'Bad Debt', color: 0x2a2430, hpMult: 1.7, speedMult: 0.66, damageMult: 1.2, sizeMult: 1.2, behavior: 'melee' },
  joker: { name: 'The Joker', color: 0x8a2ac8, hpMult: 0.75, speedMult: 1.2, damageMult: 0.85, sizeMult: 0.95, behavior: 'melee' },
  boss: { name: 'The Pit Boss', color: 0x1a5a34, hpMult: 26, speedMult: 0.7, damageMult: 1.6, sizeMult: 1.75, behavior: 'melee', isBoss: true },
};
