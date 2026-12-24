import type { Fighter } from '../entities/Fighter';

/**
 * What the Perfect Void fight lends the four kits that fight it. Null everywhere else in the game, so a kit asks
 * `voidFight?.x` and carries on as normal when nobody answers. Only ever about the player's own side.
 */
export interface VoidFight {
  /** Lightning's shocks are worth this many times over for what it has absorbed. */
  power(): number;
  /** One of the boss's purple shocks has run its course in the player. */
  absorbed(): void;
  /** Lightning Ball: one of the boss's electric balls instead. */
  summonOrb(x: number, y: number, power: number): void;
  /** Run a blow that counts as a rock, the only thing besides the balls that hurts him early on. */
  asRock(hit: () => void): void;
  /** Subterfuge's Treachery: void energy for a few seconds. */
  empower(): void;
  empowered(): boolean;
  /** Subterfuge has paid the boss off. */
  bribe(): void;
  /** Empowered, a hire is a pack of small neon demons. */
  horde(x: number, y: number): void;
  /** Where the floor ends at the bottom of the screen. */
  readonly bottom: number;
}

export let voidFight: VoidFight | null = null;
export function setVoidFight(v: VoidFight | null): void { voidFight = v; }

/** How far a body reaches past its own middle: the boss's are far bigger than any fighter. */
export function voidReach(f: Fighter, normal: number): number {
  if (!voidFight) return normal;
  return Math.max(normal, ((f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth ?? 0) + 8);
}

/** A tint with the void in it. */
export function voidTint(tint: (c: number) => number): (c: number) => number {
  return (c) => {
    const b = tint(c), k = (((b >> 16) & 255) * 0.3 + ((b >> 8) & 255) * 0.59 + (b & 255) * 0.11) / 255;
    return (Math.min(255, Math.round(30 + k * 190)) << 16) | (Math.min(255, Math.round(k * 120)) << 8) | Math.min(255, Math.round(70 + k * 240));
  };
}
