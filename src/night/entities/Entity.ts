import type { CamId, Night, Sighting } from '../Night';
import type { Light, Mat, Model, V3 } from '../Render';

/**
 * What one of the night's five is. Each file in this folder holds a whole one: how it hunts (`begin`, `update`,
 * `heated`), where it can be seen (`sightings`), what it looks like (`poses`, `scare`) and what to say about it.
 *
 * To use one somewhere else: its looks need nothing but a `Model` (`poses[name](model)`: feet on the origin, facing −z,
 * in metres), and `portrait()` in `NightArt.ts` turns that into a texture of any size. Its hunting needs only an object
 * with `Night`'s fields.
 */

export type EntityId = 'longlegs' | 'sprinter' | 'skitter' | 'twins' | 'lightsout';

/** Somewhere a pose is put for a camera or a doorway: feet at `p`, turned by `yaw`. */
export interface Stand { cam: CamId; pose: string; p: V3; yaw: number; scale?: number; pitch?: number }

export interface Scare {
  /** How many drawn steps the lunge has. */
  frames: number;
  /** Step `i` of it, before a camera at the origin that looks along +z. */
  build(m: Model, i: number): void;
  light: readonly Light[];
  sound: string;
  rate: number;
}

export interface Entity {
  readonly id: EntityId;
  readonly name: string;
  /** The hour it first stirs, on an ordinary night. */
  readonly from: number;
  /** One line each: how you notice it, and what stops it. Shown when it wakes, and when it has caught you. */
  readonly sign: string;
  readonly stop: string;
  readonly poses: Readonly<Record<string, (m: Model) => void>>;
  readonly stands: readonly Stand[];
  readonly scare: Scare;
  begin(n: Night): void;
  update(dt: number, n: Night): void;
  heated?(grate: 0 | 1 | 2, n: Night): void;
  sightings(n: Night): Sighting[];
}

/** How far into the night it is for this thing, 0 at its first hour to 1 at six. */
export const heatOf = (from: number, n: Night): number => (n.hard ? 0.5 + n.t / 480 : Math.max(0, Math.min(1, (n.t / 40 - from) / (6 - from))));
export const awake = (from: number, n: Night): boolean => n.hard || n.t / 40 >= from;
export const mixed = (a: number, b: number, k: number): number => a + (b - a) * k;

/** A point on a ball of radius `r` that faces −z: `yaw` to its left and right, `pitch` up and down. */
export const face = (r: number, yaw: number, pitch: number): V3 => [Math.sin(yaw) * Math.cos(pitch) * r, Math.sin(pitch) * r, -Math.cos(yaw) * Math.cos(pitch) * r];

/** Always the same scatter for the same number. */
export const sway = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) - 0.5; };

/** A hand of thin fingers at `p`, reaching along `to`. */
export function claw(m: Model, p: V3, to: V3, size: number, mat: Mat, nail: Mat, n = 4, spread = 0.5): void {
  const l = Math.hypot(...to) || 1, d: V3 = [to[0] / l, to[1] / l, to[2] / l], sx: V3 = Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [d[2], 0, -d[0]];
  m.egg(p, size * 0.36, mat);
  for (let i = 0; i < n; i++) {
    const k = (i / (n - 1) - 0.5) * 2 * spread, a: V3 = [p[0] + (d[0] * 0.75 + sx[0] * k) * size, p[1] + (d[1] * 0.75 + sx[1] * k + 0.12) * size, p[2] + (d[2] * 0.75 + sx[2] * k) * size];
    const b: V3 = [p[0] + (d[0] * 1.6 + sx[0] * k * 1.4) * size, p[1] + (d[1] * 1.6 + sx[1] * k * 1.4 - 0.1) * size, p[2] + (d[2] * 1.6 + sx[2] * k * 1.4) * size], c: V3 = [b[0] + (d[0] * 0.5) * size, b[1] + (d[1] * 0.5 - 0.28) * size, b[2] + (d[2] * 0.5) * size];
    m.limb(p, a, size * 0.15, size * 0.11, mat); m.limb(a, b, size * 0.12, size * 0.08, mat); m.cone(b, c, size * 0.08, size * 0.01, nail);
  }
}
