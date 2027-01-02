import type { GunType } from './LeadVisuals';

/**
 * Every gun Lead can carry, as numbers: what Barrage fires, what Disposal turns it into, its parting shot. `LeadKit` runs them.
 */

/** Dark Market Weaponry (R upgrade) sells these. */
export type MarketGun = 'flamer' | 'bazooka' | 'minigun' | 'sniper' | 'launcher';

export interface ShrapnelDef {
  n: number;
  /** As it flies out of the blast. */
  burst: number;
  /** Called back with a Hand Gun recast, on each of the two passes. */
  recall: number;
  /** It goes off on whoever it meets when called back, instead of going through them. */
  pop?: { r: number; dmg: number };
  /** Sets them alight. */
  burns?: boolean;
  /** Opens them up as the sniper does. */
  opens?: boolean;
}

export interface GunDef {
  name: string;
  emoji: string;
  desc: string;
  /** Rounds in a magazine: more rounds, more shrapnel, and lighter. */
  mag: number;
  /** A bot fires it only this close. */
  reach: number;
  shrapnel: ShrapnelDef;
  /** Parting Shot (F upgrade): how long it hangs there firing, and what it does. */
  parting: { ms: number; desc: string };
}

export const LEAD_GUNS: Record<GunType, GunDef> = {
  pistol: {
    name: 'Pistol', emoji: '🔫', desc: 'One basic bullet. 14 damage.', mag: 8, reach: 560,
    shrapnel: { n: 8, burst: 6, recall: 7 }, parting: { ms: 420, desc: 'Three aimed rounds' },
  },
  ar: {
    name: 'AR', emoji: '🪖', desc: 'A burst of 3 weaker bullets. 7 each.', mag: 30, reach: 560,
    shrapnel: { n: 18, burst: 3, recall: 4 }, parting: { ms: 560, desc: 'A full-auto burst of 8' },
  },
  rifle: {
    name: 'Hunting Rifle', emoji: '🎯', desc: 'One strong hitscan shot. 32 damage.', mag: 5, reach: 560,
    shrapnel: { n: 6, burst: 12, recall: 14 }, parting: { ms: 420, desc: 'A shot through everyone' },
  },
  shotgun: {
    name: 'Shotgun', emoji: '💥', desc: '7 close-range pellets. 5 each.', mag: 6, reach: 280,
    shrapnel: { n: 12, burst: 5, recall: 6 }, parting: { ms: 320, desc: 'Pellets in every direction' },
  },
  mg: {
    name: 'Machine Gun', emoji: '⚙️', desc: 'An inaccurate barrage of 12 bullets. 4 each.', mag: 100, reach: 500,
    shrapnel: { n: 26, burst: 2, recall: 3 }, parting: { ms: 720, desc: 'Spins, emptying its belt' },
  },
  flamer: {
    name: 'Flamethrower', emoji: '🔥', desc: 'Close-range flames. 4 a hit, and burns.', mag: 12, reach: 190,
    shrapnel: { n: 10, burst: 4, recall: 5, burns: true }, parting: { ms: 420, desc: 'A ring of fire' },
  },
  bazooka: {
    name: 'Bazooka', emoji: '🚀', desc: 'One rocket with a huge blast. 42 damage.', mag: 1, reach: 620,
    shrapnel: { n: 3, burst: 0, recall: 0, pop: { r: 60, dmg: 34 } }, parting: { ms: 460, desc: 'A rocket that hunts them' },
  },
  minigun: {
    name: 'Minigun', emoji: '🌀', desc: 'Winds up, then 45 wild bullets. 3 each.', mag: 400, reach: 430,
    shrapnel: { n: 40, burst: 2, recall: 2 }, parting: { ms: 1050, desc: 'A spinning top of bullets' },
  },
  sniper: {
    name: 'Sniper', emoji: '🔭', desc: 'Hitscan for 40. They take 25% more damage for 4 seconds.', mag: 4, reach: 760,
    shrapnel: { n: 4, burst: 16, recall: 18, opens: true }, parting: { ms: 520, desc: 'One shot for every enemy' },
  },
  launcher: {
    name: 'Grenade Launcher', emoji: '💣', desc: 'A bouncing grenade with a huge blast. 48 damage.', mag: 6, reach: 420,
    shrapnel: { n: 5, burst: 0, recall: 0, pop: { r: 52, dmg: 20 } }, parting: { ms: 380, desc: 'Four grenades' },
  },
};

export const LEAD_GUN_TYPES: GunType[] = ['pistol', 'ar', 'rifle', 'shotgun', 'mg'];
export const MARKET_GUNS: MarketGun[] = ['flamer', 'bazooka', 'minigun', 'sniper', 'launcher'];
export const isMarketGun = (t: string): t is MarketGun => (MARKET_GUNS as string[]).includes(t);
export const isLeadGun = (t: string): t is GunType => t in LEAD_GUNS;
