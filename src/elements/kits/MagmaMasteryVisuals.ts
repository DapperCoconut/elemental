import Phaser from 'phaser';
import { MAG, MagmaColorFn, noise } from './MagmaVisuals';
import { PIR } from './MagmaPirateVisuals';

/**
 * Art for Magma's mastery ability, Hand Cannon: the gun in his arms, the ball it throws and where it
 * comes down. Pure painters; `heat` is always the charge, 0–1. (The passive's crust is part of the
 * rig: `crustShell` in `MagmaVisuals`.)
 */

type G = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;
const P = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);

/** Iron going from cold, through red, to white hot. */
const HEAT: Array<[number, number]> = [
  [0, 0x33201c], [0.25, 0x7a1a10], [0.55, 0xe02a10], [0.85, 0xff4a18], [1, 0xffc060],
];
export function heatColor(heat: number): number {
  const h = Phaser.Math.Clamp(heat, 0, 1);
  let i = 1;
  while (i < HEAT.length - 1 && HEAT[i][0] < h) i++;
  const [h0, a] = HEAT[i - 1], [h1, b] = HEAT[i];
  const u = Phaser.Math.Clamp((h - h0) / (h1 - h0), 0, 1);
  const ch = (s: number): number => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * u);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/**
 * A ship's gun carried in both arms. The barrel heats from the breech to the muzzle as it charges, and
 * at full charge it shakes and spits. `kick` is 1 → 0 after the shot.
 */
export function handCannon(
  g: G, tint: MagmaColorFn, x: number, y: number, ang: number, heat: number, kick: number, t: number,
): void {
  const full = heat >= 1;
  const jig = full ? 1.8 : heat * 0.9;
  const c = Math.cos(ang), s = Math.sin(ang);
  const ox = x + Math.sin(t * 67) * jig - c * kick * 14;
  const oy = y + Math.cos(t * 79) * jig - s * kick * 14;
  const at = (u: number, v: number): Phaser.Geom.Point => P(ox + c * u - s * v, oy + s * u + c * v);
  const muzzle = at(38, 0);

  // Its light, first, so the gun stays readable on top.
  g.fillStyle(tint(MAG.magma), 0.06 + heat * 0.2);
  g.fillCircle(muzzle.x, muzzle.y, 10 + heat * 20 + Math.sin(t * 18) * 2 * heat);

  // Barrel: seven staves of iron, each at its own heat.
  const half = (u: number): number => 10.5 - u * 0.075;
  for (let i = 0; i < 7; i++) {
    const u0 = -10 + i * 6.4, u1 = u0 + 6.6;
    const local = Phaser.Math.Clamp(heat * 1.6 - i * 0.1, 0, 0.86);
    g.fillStyle(tint(heatColor(local)), 1);
    g.fillPoints([at(u0, -half(u0)), at(u1, -half(u1)), at(u1, half(u1)), at(u0, half(u0))], true);
    g.fillStyle(tint(MAG.white), 0.1 + local * 0.22);
    g.fillPoints([at(u0, -half(u0) * 0.65), at(u1, -half(u1) * 0.65), at(u1, -half(u1) * 0.25), at(u0, -half(u0) * 0.25)], true);
  }
  // Breech and knob, brass hoops, and the flared lip.
  g.fillStyle(tint(PIR.iron), 1);
  g.fillCircle(at(-11, 0).x, at(-11, 0).y, 9.6);
  g.fillCircle(at(-21, 0).x, at(-21, 0).y, 3.8);
  g.fillStyle(tint(PIR.brass), 1);
  for (const u of [-6, 10, 25]) g.fillPoints([at(u, -half(u) - 1.4), at(u + 3, -half(u) - 1.4), at(u + 3, half(u) + 1.4), at(u, half(u) + 1.4)], true);
  g.fillStyle(tint(PIR.ironLit), 1);
  g.fillPoints([at(33, -9), at(38, -11.5), at(38, 11.5), at(33, 9)], true);
  // The bore, and what is waiting in it.
  g.fillStyle(tint(MAG.scorch), 1);
  g.fillEllipse(muzzle.x, muzzle.y, 6 + Math.abs(s) * 13, 6 + Math.abs(c) * 13);
  g.fillStyle(tint(heatColor(Math.max(0.3, heat))), 0.95);
  g.fillEllipse(muzzle.x, muzzle.y, (4 + Math.abs(s) * 9) * (0.45 + heat * 0.55), (4 + Math.abs(c) * 9) * (0.45 + heat * 0.55));

  // Sparks drawn into the mouth while it charges; thrown out of it once it is full.
  const sparks = 3 + Math.round(heat * 7);
  if (kick <= 0) {
    for (let i = 0; i < sparks; i++) {
      const ph = (t * (1.6 + heat * 1.6) + noise(i, 5)) % 1;
      const d = (full ? ph : 1 - ph) * (20 + heat * 16);
      const a = ang + (noise(i, 9) - 0.5) * (full ? 1.8 : 2.8);
      g.fillStyle(tint(i % 3 ? MAG.gold : MAG.white), 0.85 * (full ? 1 - ph : ph));
      g.fillCircle(muzzle.x + Math.cos(a) * d, muzzle.y + Math.sin(a) * d, 1.2 + heat * 1.3);
    }
  }
}

/** The charge, as an arc round him that closes and then burns steady. */
export function cannonChargeRing(g: G, tint: MagmaColorFn, x: number, y: number, heat: number, t: number): void {
  const r = 34;
  g.lineStyle(4, tint(MAG.scorch), 0.5);
  g.strokeCircle(x, y, r);
  g.lineStyle(heat >= 1 ? 4 + Math.sin(t * 22) : 3, tint(heatColor(0.45 + heat * 0.55)), 0.95);
  g.beginPath();
  g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.01, heat));
  g.strokePath();
}

/** The cannonball. Cold it is dull iron with a thread of smoke; full, a glaring red ball with a white-hot heart, dragging fire. */
export function hotCannonball(
  g: G, tint: MagmaColorFn, x: number, y: number, r: number, ang: number, heat: number, t: number, seed: number,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const tail = 4 + Math.round(heat * 6);
  for (let i = tail; i >= 1; i--) {
    const u = i / tail;
    const w = Math.sin(t * 20 + i * 1.7 + seed) * r * 0.22 * u;
    g.fillStyle(tint(u > 0.75 ? MAG.smoke : heatColor(heat * (0.9 - u * 0.5))), (0.2 + heat * 0.45) * (1 - u * 0.75));
    g.fillCircle(x - c * i * r * 0.55 - s * w, y - s * i * r * 0.55 + c * w, r * (1.05 - u * 0.7));
  }
  g.fillStyle(tint(MAG.magma), 0.1 + heat * 0.24);
  g.fillCircle(x, y, r * (1.35 + heat * 0.55 + 0.06 * Math.sin(t * 24)));
  g.fillStyle(tint(heatColor(heat * 0.82)), 1);
  g.fillCircle(x, y, r);
  // The heart of it, showing through as it heats.
  g.fillStyle(tint(heatColor(Math.min(1, heat * 1.25))), 0.9);
  g.fillCircle(x + c * r * 0.18, y + s * r * 0.18, r * (0.3 + heat * 0.18));
  // Scale on the skin, turning with it and burning off.
  for (let i = 0; i < 4; i++) {
    const a = t * 6 + seed + (i / 4) * TAU;
    g.fillStyle(tint(MAG.basalt), 0.75 * (1 - heat * 0.75));
    g.fillEllipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.5, r * 0.36);
  }
  g.fillStyle(tint(MAG.white), 0.35 + heat * 0.6);
  g.fillCircle(x - r * 0.32, y - r * 0.36, r * 0.17);
}

/** On somebody the ball has softened: glowing cracks over them, more and brighter the worse it is. */
export function softenedCracks(g: G, tint: MagmaColorFn, x: number, y: number, k: number, left: number, t: number): void {
  const n = 3 + Math.round(k * 3);
  const a0 = 0.45 + 0.2 * Math.sin(t * 7);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + noise(i, 2) * 0.6;
    const pts = [P(x + Math.cos(a) * 22, y + Math.sin(a) * 22)];
    for (let j = 1; j <= 3; j++) {
      const b = a + (noise(i * 7 + j, 4) - 0.5) * 0.9;
      pts.push(P(x + Math.cos(b) * (22 - j * 5), y + Math.sin(b) * (22 - j * 5)));
    }
    g.lineStyle(4, tint(MAG.magma), a0 * 0.6 * left);
    g.strokePoints(pts, false);
    g.lineStyle(1.6, tint(MAG.white), Math.min(1, a0 + 0.35) * left);
    g.strokePoints(pts, false);
  }
}
