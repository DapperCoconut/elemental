/**
 * What a Steel turret is made of: its tier, what is bolted onto it, and whether it walks. Every number of every
 * weapon is here, and `fuse` is the one rule for what two touching turrets become.
 *
 * - Guns + guns, rockets + rockets, or any two with a part in common and the same tier: the next tier.
 * - Two of the same tier that each have something the other lacks: one turret with both, same tier.
 * - A Destroyer that has nothing else on it bolts onto a turret of any tier. So does the empty Mecha.
 */

export type Tier = 1 | 2 | 3 | 4;

/** What is bolted on (a bit mask). Nothing at all is the Mecha before it has met a turret. */
export const GUN = 1;
export const ROCKET = 2;
export const RAM = 4;

export interface Build { tier: Tier; arms: number; mecha: boolean }

export function fuse(a: Build, b: Build): Build | null {
  const mecha = a.mecha || b.mecha;
  if (!a.arms || !b.arms) {
    const t = a.arms ? a : b;
    return !t.arms || t.mecha ? null : { tier: t.tier, arms: t.arms, mecha: true };
  }
  const arms = a.arms | b.arms;
  const adds = arms !== a.arms && arms !== b.arms;
  if (adds && (a.arms === RAM || b.arms === RAM)) return { tier: Math.max(a.tier, b.tier) as Tier, arms, mecha };
  if (a.tier !== b.tier) return null;
  if (adds) return { tier: a.tier, arms, mecha };
  return a.tier < 4 ? { tier: (a.tier + 1) as Tier, arms, mecha } : null;
}

// ── Guns ─────────────────────────────────────────────────────────────────────
export interface TierStats {
  r: number; hp: number; range: number;
  /** Time between volleys (a single shell, or the start of a burst). */
  every: number;
  /** Rounds in a volley, and the gap between them. */
  burst: number; gap: number;
  dmg: number; speed: number; spread: number;
  kind: 'shell' | 'round';
}
export const TIERS: Record<Tier, TierStats> = {
  1: { r: 14, hp: 30, range: 170, every: 1300, burst: 1, gap: 0, dmg: 8, speed: 260, spread: 0, kind: 'shell' },
  // "Fires 2.5 as quick."
  2: { r: 17, hp: 60, range: 190, every: 520, burst: 1, gap: 0, dmg: 8, speed: 280, spread: 0, kind: 'shell' },
  3: { r: 20, hp: 100, range: 220, every: 1500, burst: 12, gap: 60, dmg: 2.5, speed: 560, spread: 0.09, kind: 'round' },
  4: { r: 25, hp: 170, range: 250, every: 1400, burst: 16, gap: 50, dmg: 2.5, speed: 600, spread: 0.08, kind: 'round' },
};

// ── Punisher (E upgrade): rockets ────────────────────────────────────────────
export interface RocketStats { hp: number; range: number; every: number; count: number; dmg: number; mortars: number }
export const PUNISHER: Record<Tier, RocketStats> = {
  1: { hp: 26, range: 380, every: 3400, count: 1, dmg: 18, mortars: 0 },
  2: { hp: 50, range: 420, every: 3200, count: 2, dmg: 16, mortars: 0 },
  3: { hp: 85, range: 460, every: 3000, count: 3, dmg: 16, mortars: 0 },
  4: { hp: 140, range: 500, every: 2800, count: 4, dmg: 16, mortars: 3 },
};
export const ROCKET_R = 52;
export const MORTAR_DMG = 14;
export const MORTAR_R = 48;
/** From the order to the first one landing, and between them. */
export const MORTAR_MS = 950;
export const MORTAR_GAP = 220;

// ── Destroyer (mastery): a charge ────────────────────────────────────────────
export const RAM_HP: Record<Tier, number> = { 1: 60, 2: 100, 3: 150, 4: 220 };
export const RAM_HIT: Record<Tier, number> = { 1: 18, 2: 26, 3: 36, 4: 48 };
export const CHARGE_RANGE = 240;
export const CHARGE_SPEED = 720;
export const CHARGE_EVERY = 2600;
/** With a weapon on it, the charge is only there to get it close. */
export const MIXED_HIT = 0.6;
export const MIXED_CHARGE_EVERY = 4200;

// ── Destroyer + guns: a shotgun ──────────────────────────────────────────────
export const SHOTGUN: Record<Tier, { range: number; every: number; pellets: number; dmg: number }> = {
  1: { range: 130, every: 1350, pellets: 5, dmg: 2.8 },
  2: { range: 140, every: 1100, pellets: 6, dmg: 3 },
  3: { range: 155, every: 950, pellets: 8, dmg: 3 },
  4: { range: 170, every: 850, pellets: 10, dmg: 3.2 },
};
export const SHOTGUN_SPREAD = 0.34;
export const SHOTGUN_SPEED = 640;

// ── Destroyer + rockets: a flamethrower ──────────────────────────────────────
export const FLAMER: Record<Tier, { range: number; dmg: number }> = {
  1: { range: 110, dmg: 1.8 }, 2: { range: 122, dmg: 2.6 }, 3: { range: 136, dmg: 3.6 }, 4: { range: 150, dmg: 4.8 },
};
export const FLAME_TICK = 150;
export const FLAME_HALF = 0.4;
export const FLAME_BURN = 2;
export const FLAME_BURN_EVERY = 500;
export const FLAME_BURN_MS = 2000;

// ── Mecha (Q upgrade) ────────────────────────────────────────────────────────
export const MECHA_HP = 180;
/** On a turret: this times its health, plus this much. */
export const MECHA_HP_MULT = 2;
export const MECHA_HP_ADD = 100;
export const MECHA_DMG = 1.25;
export const MECHA_REACH = 1.1;
export const MECHA_SPEED = 46;
/** Its own arm cannons, while there is no turret on it. */
export const CANNON = { range: 190, every: 1100, dmg: 12, speed: 320 };

// ── Shield Force (mastery) ───────────────────────────────────────────────────
export const SHIELD_HP: Record<Tier, number> = { 1: 25, 2: 50, 3: 90, 4: 150 };
export const SHIELD_R: Record<Tier, number> = { 1: 22, 2: 33, 3: 49, 4: 70 };

/** Two kinds of weapon in one package are tougher than either. */
const MIX_HP = 1.35;

export function hpOf(b: Build): number {
  if (!b.arms) return MECHA_HP;
  const parts = [b.arms & GUN ? TIERS[b.tier].hp : 0, b.arms & ROCKET ? PUNISHER[b.tier].hp : 0, b.arms & RAM ? RAM_HP[b.tier] : 0];
  const plain = Math.max(...parts) * (parts.filter(Boolean).length > 1 ? MIX_HP : 1);
  return Math.round(b.mecha ? plain * MECHA_HP_MULT + MECHA_HP_ADD : plain);
}

export function radiusOf(b: Build): number { return !b.arms ? 24 : TIERS[b.tier].r + (b.mecha ? 8 : 0); }

/** How far its longest weapon reaches. */
export function reachOf(b: Build): number {
  if (!b.arms) return CANNON.range;
  const far = (b.arms & RAM)
    ? Math.max(b.arms & GUN ? SHOTGUN[b.tier].range : 0, b.arms & ROCKET ? FLAMER[b.tier].range : 0)
    : Math.max(b.arms & GUN ? TIERS[b.tier].range : 0, b.arms & ROCKET ? PUNISHER[b.tier].range : 0);
  return (far || CHARGE_RANGE) * (b.mecha ? MECHA_REACH : 1);
}

/** Where a walking turret stops and fights from. */
export function standoffOf(b: Build): number {
  if (!b.arms) return 140;
  if (b.arms === RAM) return 130;
  if (b.arms & RAM) return 75;
  return (b.arms & GUN ? TIERS[b.tier].range : PUNISHER[b.tier].range) * 0.75;
}
