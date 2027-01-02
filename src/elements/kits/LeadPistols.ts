import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Owner } from './KitModule';
import type { LeadColorFn } from './LeadVisuals';
import { drawFloatingPistol } from './LeadUpgradeVisuals';

/**
 * Suppressing Fire (Lead's mastery passive): two pistols that fly to enemies on their own and shoot them. They move the same way on
 * both machines of an online match; only the owner's bullets count.
 */

const ROAM = 620;
const ORBIT = 125;
const SHOT_MS = 1100;
const BURST = 8;
const BURST_GAP_MS = 65;

export interface FloatingPistol { x: number; y: number; ang: number; nextAt: number; burst: number; recoil: number; seed: number }

export const makePistols = (f: Fighter, now: number): FloatingPistol[] =>
  [0, 1].map((i) => ({ x: f.x + (i ? 30 : -30), y: f.y - 20, ang: 0, nextAt: now + 700 + i * 450, burst: 0, recoil: 0, seed: i * 2.7 + 0.4 }));

/** Barrage of Lead: both empty their magazines. */
export function pistolBarrage(pistols: FloatingPistol[], now: number): void {
  pistols.forEach((p, i) => { p.burst = BURST; p.nextAt = now + i * 30; });
}

export function updatePistols(
  pistols: FloatingPistol[], home: Fighter, foes: Fighter[], now: number, t: number, dt: number,
  shoot: (p: FloatingPistol, ang: number, big: boolean) => void,
): void {
  const near = foes.filter((f) => Math.hypot(f.x - home.x, f.y - home.y) < ROAM).sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y));
  pistols.forEach((p, i) => {
    const foe = near.length ? near[i % near.length] : null;
    const a = t * (i ? -0.8 : 0.9) + p.seed * 2;
    const gx = foe ? foe.x + Math.cos(a) * ORBIT : home.x + Math.cos(a) * 58, gy = foe ? foe.y + Math.sin(a) * ORBIT * 0.8 : home.y - 14 + Math.sin(a) * 34;
    const d = Math.hypot(gx - p.x, gy - p.y), step = Math.min(d, (90 + d * 2.2) * dt);
    if (d > 0.5) { p.x += ((gx - p.x) / d) * step; p.y += ((gy - p.y) / d) * step; }
    const want = foe ? Math.atan2(foe.y - p.y + 12, foe.x - p.x) : home.facingAngle;
    p.ang += Phaser.Math.Angle.Wrap(want - p.ang) * Math.min(1, dt * 10);
    p.recoil = Math.max(0, p.recoil - dt * 7);
    if (now < p.nextAt) return;
    if (!foe) { p.nextAt = now + 200; p.burst = 0; return; }
    const big = p.burst > 0;
    if (big) p.burst--;
    p.nextAt = now + (p.burst > 0 ? BURST_GAP_MS : SHOT_MS);
    p.recoil = 1;
    shoot(p, want + (Math.random() - 0.5) * (big ? 0.16 : 0.06), big);
  });
}

export function drawPistols(pistols: FloatingPistol[], g: Phaser.GameObjects.Graphics, shade: Phaser.GameObjects.Graphics, col: LeadColorFn, t: number): void {
  for (const p of pistols) drawFloatingPistol(g, shade, col, p.x, p.y, p.ang, p.recoil, p.burst > 0 ? 1 : p.recoil * 0.5, t, p.seed);
}
