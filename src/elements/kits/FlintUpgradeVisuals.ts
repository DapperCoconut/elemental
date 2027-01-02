import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { FLINT, flameTongue, rnd } from './FlintVisuals';
import type { FlintColorFn } from './FlintVisuals';

/**
 * Art for Flint's upgrades and mastery: the four flame colours Geomancy turns through, the Finisher's crossed
 * blades, Accelerant's blast, the two Midnight Vigil spears and the mastered armour.
 */

// ── Geomancy's colours ──────────────────────────────────────────────────────

type FlameKey = 'flameRed' | 'flame' | 'flameLit' | 'flameCore' | 'ember' | 'molten' | 'pepper' | 'pepperLit' | 'pepperDark';

/** Red, blue, green, purple, in the order C turns through them. Each holds what it puts in place of the red's colours. */
export const HUES: readonly { name: string; flames: Partial<Record<FlameKey, number>> }[] = [
  { name: 'Red', flames: {} },
  { name: 'Blue', flames: { flameRed: 0x1638c8, flame: 0x2a8cff, flameLit: 0x7fd4ff, flameCore: 0xe8faff, ember: 0x1a50ff, molten: 0x46a8ff, pepper: 0x1c4cd8, pepperLit: 0x5a9cff, pepperDark: 0x0c1e74 } },
  { name: 'Green', flames: { flameRed: 0x0f8a2a, flame: 0x35d84a, flameLit: 0xa4f56a, flameCore: 0xf0ffd0, ember: 0x18b43c, molten: 0x5ce85a, pepper: 0x1f9a34, pepperLit: 0x6ce070, pepperDark: 0x0a4a16 } },
  { name: 'Purple', flames: { flameRed: 0x6a14b8, flame: 0xae3cff, flameLit: 0xdf9aff, flameCore: 0xfaeaff, ember: 0x8a1ee8, molten: 0xc060ff, pepper: 0x8a22c8, pepperLit: 0xc878ff, pepperDark: 0x3e0a66 } },
];

let maps: Map<number, number>[] | null = null;

/** A Flint colour as it is in flame colour `hue`: stone and steel stay as they are. */
export function hueOf(hue: number, base: number): number {
  // Built on first use: this file and FlintVisuals import each other.
  maps ??= HUES.map((h) => new Map(Object.entries(h.flames).map(([k, c]) => [FLINT[k as FlameKey], c])));
  return maps[hue]?.get(base) ?? base;
}

// ── Shared ──────────────────────────────────────────────────────────────────

function poly(g: Phaser.GameObjects.Graphics, pts: [number, number][]): void {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillPath();
}

/** A knapped flint blade from (x, y) along `ang`, its cutting edge alight. */
function flintBlade(g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, ang: number, len: number, w: number, side: number, a: number): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const P = (fx: number, fy: number): [number, number] => [x + fx * c - fy * side * s, y + fx * s + fy * side * c];
  g.fillStyle(col(FLINT.stoneDeep), a);
  poly(g, [P(0, -w * 0.5), P(len * 0.35, -w * 0.75), P(len * 0.7, -w * 0.5), P(len, w * 0.35), P(len * 0.72, w * 0.55), P(len * 0.5, w * 0.35), P(len * 0.25, w * 0.6), P(0, w * 0.4)]);
  g.fillStyle(col(FLINT.stoneLit), a);
  poly(g, [P(2, -w * 0.3), P(len * 0.36, -w * 0.5), P(len * 0.68, -w * 0.3), P(len * 0.9, w * 0.2), P(len * 0.4, 0)]);
  g.lineStyle(1.6, col(FLINT.flameCore), a);
  const edge = [P(0, w * 0.4), P(len * 0.25, w * 0.6), P(len * 0.5, w * 0.35), P(len * 0.72, w * 0.55), P(len, w * 0.35)];
  for (let i = 1; i < edge.length; i++) g.lineBetween(edge[i - 1][0], edge[i - 1][1], edge[i][0], edge[i][1]);
}

// ── Flint Finisher ──────────────────────────────────────────────────────────

/** The two blades in the hands, sweeping in from both sides to cross in front. `k` 0…1. */
export function drawCrossBlades(g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, ang: number, k: number, alpha: number): void {
  const swing = 1 - Math.pow(1 - Math.min(1, k * 1.6), 3);
  const a = alpha * Math.min(1, (1 - k) * 3);
  for (const s of [-1, 1]) {
    const at = ang + s * (1.5 - 2.2 * swing);
    flintBlade(g, col, x + Math.cos(at) * 15, y + Math.sin(at) * 15, at, 44, 10, s, a);
  }
}

/** The cut itself: two crescents of fire crossing where the dash ended, and sparks off the crossing. */
export function drawFinisher(g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, ang: number, r: number, k: number, seed: number): void {
  const fade = Math.min(1, (1 - k) * 2);
  const mx = x + Math.cos(ang) * r * 0.55;
  const my = y + Math.sin(ang) * r * 0.55;
  for (const s of [-1, 1]) {
    const grow = Phaser.Math.Clamp(k * 4 - (s > 0 ? 0.5 : 0), 0, 1);
    if (grow <= 0) continue;
    const dir = ang + s * 0.85;
    const half = r * 0.72;
    const n = 12;
    const at = (u: number, bow: number): [number, number] => {
      const d = (u * 2 - 1) * half;
      const b = bow * (1 - (u * 2 - 1) ** 2);
      return [mx + Math.cos(dir) * d + Math.cos(ang) * b, my + Math.sin(dir) * d + Math.sin(ang) * b];
    };
    for (const [c, w, al] of [[FLINT.flameRed, 20, 0.5], [FLINT.flame, 13, 0.8], [FLINT.flameCore, 6, 1]] as const) {
      const pts: [number, number][] = [];
      for (let i = 0; i <= n; i++) pts.push(at(i / n * grow, 8 + w));
      for (let i = n; i >= 0; i--) pts.push(at(i / n * grow, 8 - w * 0.35));
      g.fillStyle(col(c), al * fade);
      poly(g, pts);
    }
    for (let i = 0; i < 4; i++) {
      const [fx, fy] = at((i + 0.5) / 4 * grow, 20);
      flameTongue(g, col, fx, fy, 15 * fade, 3.6, k * 8, seed + i * 1.7 + s, fade, Math.cos(ang) * 0.5);
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = ang + (rnd(seed, i) - 0.5) * 2.6;
    const d = r * (0.2 + 0.9 * rnd(seed, i + 20)) * Math.min(1, k * 1.6);
    g.lineStyle(1.5, col(i % 3 ? FLINT.flameLit : FLINT.flameCore), fade);
    g.lineBetween(mx + Math.cos(a) * d, my + Math.sin(a) * d, mx + Math.cos(a) * (d + 8 * fade), my + Math.sin(a) * (d + 8 * fade));
  }
}

// ── Accelerant ──────────────────────────────────────────────────────────────

/** A wall of fire thrown out to radius `r`, leaving licks of it where it passed. */
export function drawAccelerant(g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, r: number, k: number, seed: number, t: number): void {
  const out = 1 - Math.pow(1 - Math.min(1, k * 1.5), 3);
  const a = 1 - k;
  const rr = r * out;
  g.fillStyle(col(FLINT.ember), 0.26 * a);
  g.fillCircle(x, y, rr);
  g.fillStyle(col(FLINT.flameLit), 0.2 * a * a);
  g.fillCircle(x, y, rr * 0.6);
  g.lineStyle(10 * a + 2, col(FLINT.flameRed), 0.6 * a);
  g.strokeCircle(x, y, rr * 0.94);
  g.lineStyle(4 * a + 1, col(FLINT.flameLit), 0.9 * a);
  g.strokeCircle(x, y, rr);
  const n = 18;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + rnd(seed, i) * 0.25;
    flameTongue(g, col, x + Math.cos(ang) * rr, y + Math.sin(ang) * rr, (16 + 12 * rnd(seed, i + 9)) * a, 5, t, seed + i * 1.3, a, Math.cos(ang) * 0.9);
  }
  // Streaks that point outward, so it reads as a rush and not a pool.
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * TAU + rnd(seed, i + 40);
    g.lineStyle(1.8, col(FLINT.flameCore), 0.85 * a);
    g.lineBetween(x + Math.cos(ang) * rr * 0.55, y + Math.sin(ang) * rr * 0.55, x + Math.cos(ang) * rr * 0.84, y + Math.sin(ang) * rr * 0.84);
  }
}

// ── Geomancy ────────────────────────────────────────────────────────────────

/** The floor cracks in a ring of flint round the feet, and the new colour comes up through it. */
export function drawGeomancy(g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, k: number, seed: number): void {
  const a = 1 - k;
  const rise = Math.sin(Math.min(1, k * 1.5) * Math.PI);
  const fy = y + 14;
  g.fillStyle(col(FLINT.ember), 0.35 * a);
  g.fillEllipse(x, fy, 108, 56);
  g.lineStyle(3, col(FLINT.flameLit), a);
  g.strokeEllipse(x, fy, 60 + 70 * k, 30 + 36 * k);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU + 0.2;
    const bx = x + Math.cos(ang) * 46;
    const by = fy + Math.sin(ang) * 23;
    const h = (14 + 9 * rnd(seed, i)) * rise;
    flameTongue(g, col, bx, by, h * 1.7, 6, k * 7, seed + i * 2, a, Math.cos(ang) * 0.35);
    g.fillStyle(col(FLINT.stoneDeep), a);
    g.fillTriangle(bx - 6, by + 2, bx + 6, by + 2, bx + Math.cos(ang) * 5, by - h);
    g.fillStyle(col(FLINT.stoneLit), a);
    g.fillTriangle(bx - 4, by + 1, bx, by + 1, bx + Math.cos(ang) * 4, by - h * 0.85);
    g.lineStyle(1.2, col(FLINT.flameLit), a);
    g.lineBetween(x + Math.cos(ang) * 16, fy + Math.sin(ang) * 8, bx, by);
  }
}

// ── Midnight Vigil ──────────────────────────────────────────────────────────

/** The middle of each spear on the back, off the body's centre. */
export const VIGIL_SEAT: readonly [number, number][] = [[-15, -12], [15, -12]];

/** A flaming spear, middle at (x, y): a bound shaft, a long flint head, and fire streaming off it. */
export function drawVigilSpear(g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, ang: number, t: number, alpha: number): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const P = (fx: number, fy: number): [number, number] => [x + fx * c - fy * s, y + fx * s + fy * c];
  const line = (f0: number, f1: number, w: number, color: number, a: number): void => {
    const [ax, ay] = P(f0, 0);
    const [bx, by] = P(f1, 0);
    g.lineStyle(w, col(color), a * alpha);
    g.lineBetween(ax, ay, bx, by);
  };
  line(-34, 22, 7, FLINT.ember, 0.25);
  line(-34, 22, 3.8, FLINT.stoneDeep, 1);
  line(-33, 21, 1.6, FLINT.stoneLit, 1);
  // The binding under the head.
  for (let i = 0; i < 4; i++) line(11 + i * 3, 12.4 + i * 3, 5, i % 2 ? FLINT.flameRed : FLINT.edge, 1);
  // Fire off the head, streaming back along the shaft.
  for (let i = 0; i < 4; i++) {
    const [fx, fy] = P(33 - i * 6, (i % 2 ? 1 : -1) * 2.5);
    const back = Math.atan2(-c, s) + Math.PI;
    flameTongue(g, col, fx, fy, 15 - i * 2, 4, t, i * 2.3, 0.9 * alpha, c * 0.7 + Math.sin(back) * 0.15);
  }
  g.fillStyle(col(FLINT.stoneDeep), alpha);
  poly(g, [P(44, 0), P(33, -6.5), P(24, -5), P(20, 0), P(24, 5), P(33, 6.5)]);
  g.fillStyle(col(FLINT.stoneLit), alpha);
  poly(g, [P(41, -0.6), P(33, -4.4), P(25, -3), P(24, 0)]);
  const [tx, ty] = P(44, 0);
  for (const sd of [-1, 1]) {
    const [ex, ey] = P(33, 6.5 * sd);
    const [bx, by] = P(24, 5 * sd);
    g.lineStyle(1.3, col(FLINT.flameCore), alpha);
    g.lineBetween(tx, ty, ex, ey);
    g.lineBetween(ex, ey, bx, by);
  }
}

// ── The mastered armour ─────────────────────────────────────────────────────

/** The war mask: black flint in overlapping plates with fire in every seam, a blade down the brow and a tusked jaw. */
export function drawWarMask(g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, a: number, t: number, flare: number): void {
  const pulse = 0.75 + 0.25 * Math.sin(t * 4);
  const both = (pts: [number, number][]): void => { for (const s of [-1, 1]) poly(g, pts.map(([px, py]) => [x + px * s, y + py])); };
  // The fire behind it, showing through the seams.
  g.fillStyle(col(FLINT.ember), a);
  poly(g, [[-18, -13], [0, -18], [18, -13], [19, 1], [12, 13], [0, 18], [-12, 13], [-19, 1]].map(([px, py]) => [x + px, y + py] as [number, number]));
  g.fillStyle(col(FLINT.flameLit), 0.6 * pulse * a);
  g.fillCircle(x, y + 2, 11);
  // Cheek plates, brow plates, jaw.
  g.fillStyle(col(FLINT.stoneDeep), a);
  both([[19, -12], [20, 1], [14, 11], [9, 4], [3, 0], [13, -2]]);
  both([[1, -18], [12, -16], [19, -12], [14, -5], [2, -8]]);
  both([[1, 5], [8, 6], [12, 12], [5, 18], [1, 16]]);
  g.fillStyle(col(FLINT.stone), a);
  both([[18, -8], [18, 0], [14, 8], [11, 3], [15, -2]]);
  both([[2, -16], [11, -14], [16, -11], [12, -8], [2, -11]]);
  both([[2, 7], [7, 8], [9, 12], [5, 15], [2, 14]]);
  // Knapped highlights.
  g.lineStyle(1.1, col(FLINT.edge), 0.85 * a);
  for (const s of [-1, 1]) {
    g.lineBetween(x + 2 * s, y - 16, x + 11 * s, y - 14);
    g.lineBetween(x + 11 * s, y - 14, x + 17 * s, y - 11);
    g.lineBetween(x + 18 * s, y - 8, x + 18 * s, y);
    g.lineBetween(x + 2 * s, y + 7, x + 7 * s, y + 8);
  }
  // The slits.
  g.fillStyle(col(FLINT.flame), (0.7 + 0.3 * flare) * a);
  g.fillEllipse(x - 7.2, y - 3.6, 11, 6);
  g.fillEllipse(x + 7.2, y - 3.6, 11, 6);
  // Tusks off the jaw.
  g.fillStyle(col(FLINT.edge), a);
  both([[7, 13], [11, 10], [12.5, 3.5], [9.5, 8]]);
  // The blade down the brow and nose.
  g.fillStyle(col(FLINT.stoneDeep), a);
  poly(g, [[x, y - 27], [x + 4, y - 14], [x + 2, y + 6], [x, y + 9], [x - 2, y + 6], [x - 4, y - 14]]);
  g.fillStyle(col(FLINT.stoneLit), a);
  poly(g, [[x, y - 25], [x, y + 7], [x - 2.6, y - 13]]);
  g.lineStyle(1.2, col(FLINT.flameCore), pulse * a);
  g.lineBetween(x, y - 26, x, y + 7);
}

/** Over the rig: horns swept up off the mask, layered shoulder blades and a throat guard with the fire's sigil. */
export function drawWarPlate(g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, a: number, t: number, flare: number): void {
  const pulse = 0.7 + 0.3 * Math.sin(t * 4 + 1);
  for (const s of [-1, 1]) {
    const at = (pts: [number, number][]): [number, number][] => pts.map(([px, py]) => [x + px * s, y + py]);
    // Shoulder: three flint blades fanned outward, each rimmed with fire.
    for (let i = 2; i >= 0; i--) {
      const d = i * 4.5;
      g.fillStyle(col(FLINT.flame), 0.85 * pulse * a);
      poly(g, at([[13, 10 + d], [20, 2 + d], [33 - i * 2, -3 + d * 1.5], [26, 9 + d], [17, 15 + d]]));
      g.fillStyle(col(FLINT.stoneDeep), a);
      poly(g, at([[13, 9 + d], [20, 3 + d], [31 - i * 2, -1 + d * 1.5], [25, 8 + d], [17, 13 + d]]));
      g.fillStyle(col(FLINT.stoneLit), a);
      poly(g, at([[17, 7 + d], [21, 4 + d], [28 - i * 2, 1 + d * 1.5], [22, 7 + d]]));
    }
    // Horn.
    g.fillStyle(col(FLINT.stoneDeep), a);
    poly(g, at([[8, -15], [15, -13], [22, -20], [23, -29], [18, -39], [18, -29], [14, -22]]));
    g.fillStyle(col(FLINT.stoneLit), a);
    poly(g, at([[12, -16], [18, -21], [20.5, -28], [18.8, -34], [18.4, -27], [14.5, -20]]));
    g.lineStyle(1.2, col(FLINT.flameLit), (0.7 + 0.3 * flare) * a);
    g.lineBetween(x + 8 * s, y - 15, x + 14 * s, y - 22);
    g.lineBetween(x + 14 * s, y - 22, x + 18 * s, y - 29);
    g.lineBetween(x + 18 * s, y - 29, x + 18 * s, y - 39);
    flameTongue(g, col, x + 18 * s, y - 37, 7 + 5 * flare, 2, t, 5 + s, a, 0.1 * s);
  }
  // Throat guard.
  g.fillStyle(col(FLINT.stoneDeep), a);
  poly(g, [[x - 13, y + 15], [x, y + 20], [x + 13, y + 15], [x + 8, y + 24], [x, y + 29], [x - 8, y + 24]]);
  g.lineStyle(1, col(FLINT.edge), 0.9 * a);
  g.lineBetween(x - 13, y + 15, x, y + 20);
  g.lineBetween(x, y + 20, x + 13, y + 15);
  g.fillStyle(col(FLINT.flameLit), pulse * a);
  poly(g, [[x, y + 20.5], [x + 3, y + 24], [x, y + 27.5], [x - 3, y + 24]]);
  g.fillStyle(col(FLINT.flameCore), pulse * a);
  g.fillCircle(x, y + 24, 1.3);
}
