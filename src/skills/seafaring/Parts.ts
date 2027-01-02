import type Phaser from 'phaser';
import type { OblivionScene } from '../../isles/sea/OblivionScene';

/**
 * The open sea is made of parts: currents, wrecks, Gulpers, trade, islands, weather. `OblivionScene` is the ship and the water, and gives
 * every part its frame; a part says what it puts on the chart (`dots`) and what the guns may fire at (`foes`).
 */
export type Sea = OblivionScene;
export type G = Phaser.GameObjects.Graphics;
export interface Pt { x: number; y: number }
export interface Dot extends Pt {
  kind: 'wreck' | 'current' | 'islet' | 'gulper' | 'goal' | 'cross' | 'ghost' | 'race' | 'shoal' | 'patrol';
  color: number; name: string;
  /** How near the ship has to be for it to show at all; an edge marker points the way from just outside the screen. */
  far: number;
  /** Always pointed at, however far. */
  lead?: boolean;
  dim?: boolean;
}
export interface Foe extends Pt { r: number; hit(n: number, at: Pt): void; /** Lower is fired at first. */ worry: number; /** The guns leave it alone; a harpoon may still be thrown at it. */ calm?: boolean }
export interface SeaPart {
  step(dt: number): void;
  under?(g: G, t: number): void;
  over?(g: G, t: number): void;
  hud?(g: G, t: number): void;
  dots?(): Dot[];
  foes?(): Foe[];
}
export const TAU = Math.PI * 2;
export const gap = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
export const wrap = (a: number): number => { let x = a % TAU; if (x > Math.PI) x -= TAU; if (x < -Math.PI) x += TAU; return x; };
export const turnTo = (a: number, to: number, by: number): number => { const d = wrap(to - a); return Math.abs(d) <= by ? to : a + Math.sign(d) * by; };
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
