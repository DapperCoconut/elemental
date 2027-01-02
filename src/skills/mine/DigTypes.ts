import type Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { FloorPlan, NodeSpec } from './DigFloor';
import type { FoeKind, GuardDef, MineDef, Move } from './Mines';

export type G = Phaser.GameObjects.Graphics;
export type MobKind = FoeKind | 'eater' | 'sleeper' | 'glutton' | 'old' | 'guard';
export type Act = Move | 'lunge' | 'spit' | 'fuse' | 'pop' | 'idle';

/** Anything down here that can be hit: an ordinary fighter's body, with its real health kept here. */
export interface Thing {
  f: Fighter | null; x: number; y: number; r: number; hp: number; max: number; up: boolean;
  shown: number; shake: number; hitAt: number; blowAt: number;
  node?: NodeSpec & { vx: number; vy: number; /** Shadow Ore in lamplight, 0 to 1. */ solid: number; /** A star's warmth. */ heat: number; cut: number; fuse: number; lit: number };
  mob?: Mob;
}
export interface Mob {
  kind: MobKind; color: number; guard?: GuardDef; bite: number; look: number; hop: number; gape: number; act: Act; phase: 'wind' | 'go' | 'rest'; t: number; len: number; aim: number; cool: number; landed: boolean; woke: number;
  tx: number; ty: number; z: number; under: boolean; order: number; rage: boolean;
  /** An Eater: what is in it, and how it is getting on. */
  ate: Record<string, number>; full: number; baited: number; shadow?: true; nose?: true; chew: Thing | null; stay: number; pet?: true;
}
export interface Loose { x: number; y: number; z: number; vx: number; vy: number; vz: number; mat: string; t: number; spin: number; crushed?: true }
export type BlastKind = 'plain' | 'oil' | 'shaped' | 'sticky' | 'linked' | 'vein' | 'great';

/** What the parts of a dig ask of the whole. `DigKit` is it. */
export interface DigWorld {
  readonly scene: Phaser.Scene;
  readonly player: Fighter;
  readonly def: MineDef;
  readonly plan: FloorPlan;
  readonly floor: number;
  things: Thing[];
  loose: Loose[];
  /** Seconds on this floor. */
  readonly t: number;
  burst(x: number, y: number, c: number, n: number, v: number): void;
  ring(x: number, y: number, r: number, c: number, ms?: number): void;
  shake(ms: number, k: number): void;
  hurt(n: number): void;
  /** Something heavy lands on the rock itself: ore it breaks is yours. */
  smash(x: number, y: number, r: number, k: number): void;
  /** Ends this thing as if it had been worked through. */
  finish(o: Thing, by: 'hand' | 'keg' | 'rock'): void;
  drop(x: number, y: number, mat: string, n: number): void;
  addMob(kind: MobKind, x: number, y: number, o?: Partial<Mob>): Thing | null;
  remove(o: Thing): void;
  /** 0 to 1: how much of your own lamplight is on a spot. */
  lamplight(x: number, y: number): number;
  say(s: string, color?: string, ms?: number): void;
}
export const nodesOf = (w: DigWorld): (Thing & { node: NonNullable<Thing['node']> })[] => w.things.filter((o) => o.up && o.node) as (Thing & { node: NonNullable<Thing['node']> })[];
export const mobsOf = (w: DigWorld): (Thing & { mob: Mob })[] => w.things.filter((o) => o.up && o.mob) as (Thing & { mob: Mob })[];
