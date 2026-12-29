import type Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';

/**
 * Venom, the boss under his own quest counter. `VenomKit` runs the fight, a `Strain` is what he has eaten: one for each
 * element he can absorb and one for each pair of them, each with its own numbers, bubbles, brood, floor and ultimate
 * (`VenomStrains`, `VenomStrainsHard`). Everything drawn is in `VenomArt` (him and the basement) and `VenomLooks` (what he throws).
 */

export type G = Phaser.GameObjects.Graphics;
export interface Pal { dark: number; hide: number; lit: number; glow: number; hot: number }

/** The walls he runs along, and the floor the player has. */
export const TRACK = { l: 96, r: 864, t: 96, b: 496 };
export const FLOOR = { l: 44, r: 916, t: 44, b: 556 };
export const TAU = Math.PI * 2;

export type ShotLook = 'glob' | 'flame' | 'drop' | 'thorn' | 'gust' | 'rock' | 'tar' | 'shade' | 'icicle' | 'gem' | 'spore' | 'fang' | 'moon' | 'wisp' | 'grain' | 'cog'
  | 'bolt' | 'vial' | 'card' | 'note' | 'ray' | 'magnet' | 'blade' | 'plasma' | 'ball' | 'bat' | 'ring' | 'digit' | 'packet' | 'mask' | 'bullet' | 'rot' | 'eye';
export interface ShotSpec {
  look: ShotLook; v: number; r: number; dmg: number;
  /** Radians a second it bends, or steers after the player with `home`. */
  curve?: number; home?: number;
  /** Snakes from side to side: pixels and turns a second. */
  wave?: [number, number];
  accel?: number; bounce?: number;
  /** Hangs still in the air: from, for (ms). It is aimed again when it lets go. */
  stall?: [number, number];
  /** Comes down after this many ms and leaves some of his floor behind. */
  land?: number;
  /** Bursts into this many after so many ms. */
  split?: [number, number];
  life?: number;
}
export interface Shot extends ShotSpec { x: number; y: number; a: number; born: number; pal: Pal; ox?: number; n: number; done?: boolean; stalled?: boolean }

export type FloorLook = 'acid' | 'fire' | 'water' | 'thorns' | 'wind' | 'rubble' | 'oil' | 'shade' | 'ice' | 'crystal' | 'mould' | 'blood' | 'well' | 'soul' | 'sand' | 'slag'
  | 'volt' | 'toxin' | 'felt' | 'sound' | 'light' | 'poles' | 'iron' | 'plasma' | 'powder' | 'echo' | 'rubber' | 'graph' | 'static' | 'dread' | 'smoke' | 'rot' | 'gore';
export interface FloorSpec {
  look: FloorLook; r: number; ms: number;
  /** Damage each half second stood in it. */
  dps: number; slow?: number;
  /** slip: no grip. grow: spreads. root: holds you a moment, once. pull: drags to its middle. fuse: burns once lit. drift: wanders. shock: only hurts in beats. bounce: throws you out. */
  fx?: 'slip' | 'grow' | 'root' | 'pull' | 'fuse' | 'drift' | 'shock' | 'bounce';
}
export interface Pool { x: number; y: number; r: number; spec: FloorSpec; pal: Pal; born: number; dies: number; hitAt: number; seed: number; litAt?: number; held?: boolean }

export interface Blast { x: number; y: number; r: number; born: number; at: number; dmg: number; pal: Pal; look?: 'rock' | 'arm' | 'bolt' | 'spike' | 'hammer' | 'card' | 'jaws'; then?: () => void; side?: number }
export interface Beam {
  /** Fixed to his mouth, `off` radians from where he looks, unless it has an origin of its own. */
  x: number; y: number; a: number; mouth: boolean; off: number; w: number; len: number;
  born: number; fires: number; ends: number; dmg: number; spin: number; hitAt: number; pal: Pal; look: string; push?: number; trail?: boolean; trailAt?: number; main?: boolean; locked?: boolean;
}
export interface Ring { x: number; y: number; r: number; v: number; max: number; band: number; dmg: number; gap: number; half: number; hit: boolean; pal: Pal; born: number; look?: 'note' | 'ice' | 'plain' }
/** A wall of something crossing the floor, with a gap in it. */
export interface Tide { axis: 'x' | 'y'; dir: 1 | -1; pos: number; v: number; gap: number; half: number; thick: number; dmg: number; hit: boolean; at: number; pal: Pal; look: 'water' | 'ghost' | 'sand' | 'scan' }
/** Something that runs down a marked lane. */
export interface Lane { x: number; y: number; a: number; len: number; w: number; born: number; at: number; ms: number; dmg: number; hit: boolean; pal: Pal; look: 'slug' | 'hound' | 'ghost' | 'saw' | 'ball' | 'car' | 'tornado' }

export type Behaviour =
  /** Runs at you and bites. */ | 'chase'
  /** Runs at you and goes off. */ | 'bomb'
  /** Keeps its distance and shoots. */ | 'shoot'
  /** Circles, then darts through you. */ | 'dart'
  /** Goes back to him with what it bit out of you. */ | 'leech'
  /** Appears somewhere else every so often. */ | 'blink'
  /** Bounces off the walls. */ | 'bounce'
  /** Two more when it dies. */ | 'split'
  /** Only moves while your cursor is elsewhere. */ | 'stalk'
  /** Sits where it hatched and shoots. */ | 'turret'
  /** Hangs on and slows you. */ | 'cling'
  /** Gets up again once. */ | 'rise';
export interface BroodSpec { look: string; beh: Behaviour; hp: number; v: number; dmg: number; r: number; n: number }
export interface Minion {
  body: Fighter; spec: BroodSpec; pal: Pal; x: number; y: number; a: number; born: number; biteAt: number; actAt: number; seed: number; dead: boolean;
  /** Per behaviour: a phase, a spare angle, a once-only flag. */
  mode: number; aux: number; used: boolean;
  /** Hard mode: the one that is feeding him. */
  healer?: boolean; vx?: number; vy?: number;
}

export interface BubbleSpec {
  look: string; r: number;
  /** What it does beside blowing up. */
  burst?: (v: Venom, b: Bubble) => void;
  tick?: (v: Venom, b: Bubble, dt: number) => void;
}
export interface Bubble { body: Fighter; spec: BubbleSpec; pal: Pal; x: number; y: number; fx: number; fy: number; born: number; lands: number; seed: number; dead: boolean; hatchAt: number; mem: number; size: number }

/** A shot of the hard fight: slow, homing, 10 health, and full of the small ones. */
export interface Orb { body: Fighter; x: number; y: number; a: number; born: number; dead: boolean; pal: Pal }

export interface Strain {
  id: string;
  /** What the health bar calls him. */
  title: string;
  /** The gift, in a few words, beside his name. */
  perk: string;
  pal: Pal;
  /** Times the plain slug's: how fast he goes, hits and attacks, and how much of a blow he feels. */
  speed: number; dmg: number; rate: number; taken: number; regen?: number;
  shot: ShotSpec & { n: number; every: number; spread: number; /** All at once, in a fan. */ fan?: boolean };
  floor: FloorSpec;
  beam: { look: string; w: number; sweep?: number; push?: number; trail?: boolean; refract?: boolean; echo?: number; quick?: boolean };
  bubble: BubbleSpec;
  brood: BroodSpec;
  /** The last phase hatches one of these at random instead. */
  broods?: BroodSpec[];
  dash?: { trail?: boolean; twice?: boolean; wall?: (v: Venom, x: number, y: number) => void };
  /** Runs every frame he is wearing it. */
  tick?: (v: Venom, dt: number) => void;
  ult?: { name: string; ms: number; run: (v: Venom) => void };
}

/** What a strain may do to the fight. */
export interface Venom {
  readonly now: number;
  readonly hard: boolean;
  readonly strain: Strain;
  /** His head, and which way it looks. */
  readonly hx: number; readonly hy: number; readonly ha: number;
  readonly player: Fighter;
  readonly bubbles: Bubble[];
  readonly minions: Minion[];
  readonly pools: Pool[];
  readonly shots: Shot[];
  /** Clock and memory for a strain's `tick`, wiped with the strain. */
  mem: Record<string, number>;
  /** Run later, unless the fight has moved on by then. */
  after(ms: number, fn: () => void): void;
  aim(x?: number, y?: number): number;
  shot(x: number, y: number, a: number, over?: Partial<ShotSpec>): Shot;
  pool(x: number, y: number, over?: Partial<FloorSpec>): Pool;
  blast(x: number, y: number, r: number, warn: number, dmg: number, over?: Partial<Blast>): void;
  beam(over: Partial<Beam> & { warn: number; ms: number }): Beam;
  ring(x: number, y: number, over?: Partial<Ring>): void;
  tide(over: Partial<Tide> & { warn: number }): void;
  lane(x: number, y: number, a: number, over?: Partial<Lane> & { warn?: number }): void;
  /** Drags (or with a minus, shoves) the player for a while. */
  pull(x: number, y: number, force: number, ms: number): void;
  slow(mult: number, ms: number): void;
  dark(strength: number, ms: number): void;
  bubble(x: number, y: number, fromX?: number, fromY?: number): void;
  hatch(x: number, y: number, n?: number): void;
  hurt(amount: number, x: number, y: number): void;
  spark(x: number, y: number, r: number, color: number): void;
  shake(ms: number, force: number): void;
  sound(name: string): void;
  heal(n: number): void;
  /** A point on the floor, kept on it. */
  floorAt(x: number, y: number): { x: number; y: number };
}
