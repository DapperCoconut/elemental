import Phaser from 'phaser';
import { CU, CopperColorFn, PYLON_CAP, PYLON_SCALE, drawBolt } from './CopperVisuals';

/**
 * Art for Copper's upgrades and mastery: Super-static's lightning fields, Mk2's small storms, the
 * knots where chains cross, Living Spark's turning beam and its strike, and the current that runs
 * through the ability cards while the mastered robot stands in a field.
 */

const TAU = Math.PI * 2;

function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** Super-static: scorched floor with a broken ring of current round it, forks creeping out from the strike and live arcs on top. */
export function drawField(g: Phaser.GameObjects.Graphics, col: CopperColorFn, x: number, y: number, r: number, t: number, seed: number, fade: number): void {
  g.fillStyle(0x0d1a24, 0.34 * fade);
  g.fillCircle(x, y, r);
  g.fillStyle(col(CU.sparkDeep), (0.13 + Math.sin(t * 5 + seed) * 0.03) * fade);
  g.fillCircle(x, y, r * 0.96);
  // Forked scorch marks burnt outward from where the bolt landed.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rnd(seed, i) * 0.6;
    const m = r * (0.4 + rnd(seed, i + 10) * 0.15);
    const mx = x + Math.cos(a) * m, my = y + Math.sin(a) * m;
    g.lineStyle(3, 0x1a1410, 0.5 * fade);
    g.lineBetween(x, y, mx, my);
    g.lineStyle(1.8, 0x1a1410, 0.45 * fade);
    for (const sp of [-0.35, 0.3]) {
      const e = r * (0.74 + rnd(seed, i + 20) * 0.18);
      g.lineBetween(mx, my, x + Math.cos(a + sp) * e, y + Math.sin(a + sp) * e);
    }
  }
  // The rim: arcs jumping round it, with gaps.
  const s = Math.floor(t * 14) + Math.floor(seed * 100);
  const n = 9;
  for (let i = 0; i < n; i++) {
    if (rnd(s, i) < 0.22) continue;
    const a0 = (i / n) * TAU + t * 0.5, a1 = a0 + TAU / n;
    drawBolt(g, x + Math.cos(a0) * r, y + Math.sin(a0) * r, x + Math.cos(a1) * r, y + Math.sin(a1) * r, s + i, 1.1, 0.75 * fade, 0.32, 4, col);
  }
  // Loose arcs across the middle, and motes lifting off it.
  for (let i = 0; i < 3; i++) {
    const a = rnd(s, i + 30) * TAU, b = a + 1.6 + rnd(s, i + 40) * 2;
    const ra = r * (0.3 + rnd(s, i + 50) * 0.6), rb = r * (0.3 + rnd(s, i + 60) * 0.6);
    drawBolt(g, x + Math.cos(a) * ra, y + Math.sin(a) * ra, x + Math.cos(b) * rb, y + Math.sin(b) * rb, s + i + 70, 0.8, 0.6 * fade, 0.4, 4, col);
  }
  for (let i = 0; i < 6; i++) {
    const k = (t * 0.7 + rnd(seed, i + 80)) % 1;
    const a = rnd(seed, i + 90) * TAU, m = r * rnd(seed, i + 95) * 0.85;
    g.fillStyle(col(CU.spark), (1 - k) * 0.8 * fade);
    g.fillCircle(x + Math.cos(a) * m, y + Math.sin(a) * m - k * 22, 1.8 * (1 - k) + 0.6);
  }
}

/** Mk2: the small storm round a pylon while Chain runs through it. */
export function drawMiniStorm(g: Phaser.GameObjects.Graphics, col: CopperColorFn, x: number, y: number, r: number, t: number, seed: number, fade: number): void {
  g.fillStyle(col(CU.sparkDeep), 0.1 * fade);
  g.fillCircle(x, y, r);
  const pulse = (t * 1.8 + seed) % 1;
  g.lineStyle(2 * (1 - pulse) + 0.5, col(CU.spark), 0.6 * (1 - pulse) * fade);
  g.strokeCircle(x, y, r * pulse);
  const s = Math.floor(t * 12 + seed * 9);
  for (let i = 0; i < 4; i++) {
    const a = rnd(s, i) * TAU;
    drawBolt(g, x, y + 4, x + Math.cos(a) * r, y + Math.sin(a) * r, s + i, 0.9, 0.7 * fade, 0.36, 5, col);
  }
}

/** Cross-chain: a white-hot knot where two links cross. */
export function drawCrossKnot(g: Phaser.GameObjects.Graphics, col: CopperColorFn, x: number, y: number, t: number, fade: number): void {
  const r = 9 + Math.sin(t * 22 + x) * 2;
  g.fillStyle(col(CU.sparkDeep), 0.3 * fade);
  g.fillCircle(x, y, r * 1.9);
  g.fillStyle(col(CU.spark), 0.7 * fade);
  g.fillCircle(x, y, r);
  g.fillStyle(CU.sparkHot, fade);
  g.fillCircle(x, y, r * 0.5);
  const s = Math.floor(t * 20) + Math.round(x);
  for (let i = 0; i < 4; i++) {
    const a = rnd(s, i) * TAU;
    drawBolt(g, x, y, x + Math.cos(a) * 26, y + Math.sin(a) * 26, s + i, 0.9, 0.8 * fade, 0.4, 3, col);
  }
}

/**
 * Living Spark's beam: a blue bar turning about the pylon's middle, as far as a strike now would go.
 * `lined`: it points at another pylon, so a click passes it on.
 */
export function drawSparkBeam(g: Phaser.GameObjects.Graphics, col: CopperColorFn, x: number, y: number, ang: number, len: number, t: number, lined: boolean, leftK: number): void {
  const cx = Math.cos(ang), cy = Math.sin(ang);
  // The sweep it leaves behind it.
  for (let i = 1; i <= 5; i++) {
    g.lineStyle(3, col(CU.sparkDeep), 0.16 * (1 - i / 6));
    g.lineBetween(x, y, x + Math.cos(ang - i * 0.05) * len, y + Math.sin(ang - i * 0.05) * len);
  }
  g.lineStyle(lined ? 9 : 6, col(CU.sparkDeep), lined ? 0.55 : 0.32);
  g.lineBetween(x, y, x + cx * len, y + cy * len);
  g.lineStyle(lined ? 3.4 : 2, col(CU.spark), lined ? 1 : 0.75);
  g.lineBetween(x, y, x + cx * len, y + cy * len);
  if (lined) {
    g.lineStyle(1.2, CU.sparkHot, 1);
    g.lineBetween(x, y, x + cx * len, y + cy * len);
    const px = x + cx * len, py = y + cy * len, r = 26 + Math.sin(t * 16) * 3;
    g.lineStyle(2, col(CU.spark), 0.9);
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(px, py, r, t * 3 + i * TAU / 4, t * 3 + i * TAU / 4 + 0.9); g.strokePath(); }
  }
  for (let i = 0; i < 4; i++) {
    const u = ((t * 1.6 + i / 4) % 1) * len;
    g.fillStyle(CU.sparkHot, 0.9);
    g.fillCircle(x + cx * u, y + cy * u, 1.8);
  }
  // The hub: a gyroscope of light round the pylon, whose outer ring empties with the time left to strike.
  g.fillStyle(col(CU.spark), 0.2);
  g.fillCircle(x, y, 24);
  g.lineStyle(2, col(CU.spark), 0.9);
  g.strokeEllipse(x, y, 52, 20 + Math.sin(t * 4) * 8);
  g.lineStyle(3, CU.sparkHot, 0.95);
  g.beginPath(); g.arc(x, y, 32, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.001, leftK)); g.strokePath();
}

/** The strike itself. `k` 0→1 over its life; `caught`: another pylon took it. */
export function drawSparkStrike(g: Phaser.GameObjects.Graphics, col: CopperColorFn, ax: number, ay: number, bx: number, by: number, k: number, seed: number, caught: boolean): void {
  const fade = 1 - k;
  const s = seed + Math.floor(k * 7);
  drawBolt(g, ax, ay, bx, by, s, 5.5 * fade + 1, fade, 0.07, 0, col);
  drawBolt(g, ax, ay, bx, by, s + 5, 2.2, fade, 0.16, 0, col);
  drawBolt(g, ax, ay, bx, by, s + 9, 1.2, 0.7 * fade, 0.24, 0, col);
  const r = (caught ? 46 : 22) * (0.4 + k * 0.6);
  g.fillStyle(col(CU.spark), 0.4 * fade);
  g.fillCircle(bx, by, r);
  g.lineStyle(caught ? 3 : 1.5, CU.sparkHot, fade);
  g.strokeCircle(bx, by, r);
}

/** At the limit: the pylon that comes down when the next goes up. */
export function drawNextToGo(g: Phaser.GameObjects.Graphics, col: CopperColorFn, x: number, y: number, t: number): void {
  const k = PYLON_SCALE;
  g.lineStyle(1.6, col(CU.brass), 0.55 + Math.sin(t * 5) * 0.2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t * 0.6;
    g.lineBetween(x + Math.cos(a) * 17 * k, y + 8 * k + Math.sin(a) * 7 * k, x + Math.cos(a + 0.55) * 17 * k, y + 8 * k + Math.sin(a + 0.55) * 7 * k);
  }
  g.fillStyle(col(CU.brass), 0.8);
  const ty = y - PYLON_CAP - 14 + Math.sin(t * 5) * 1.5;
  g.fillTriangle(x - 5, ty - 5, x + 5, ty - 5, x, ty + 2);
}

/** Standing in a field: lightning runs the length of an ability card, round its edge and across its face. */
export function drawCardCurrent(g: Phaser.GameObjects.Graphics, col: CopperColorFn, x: number, y: number, w: number, h: number, t: number, i: number): void {
  const s = Math.floor(t * 18) + i * 41;
  g.fillStyle(col(CU.sparkDeep), 0.1 + rnd(s, 9) * 0.08);
  g.fillRect(x, y, w, h);
  const run = (t * 1.5 + i * 0.17) % 1;
  const head = x + run * w, tail = Math.max(x, head - w * 0.55);
  drawBolt(g, tail, y + h * (0.25 + rnd(s, 1) * 0.5), head, y + h * (0.25 + rnd(s, 2) * 0.5), s, 1.5, 0.95, 0.24, 7, col);
  drawBolt(g, x, y + (s % 2 ? 0 : h), x + w, y + (s % 2 ? 0 : h), s + 3, 0.8, 0.7, 0.05, 9, col);
  g.fillStyle(CU.sparkHot, 0.95);
  g.fillCircle(head, y + h * (0.25 + rnd(s, 2) * 0.5), 2.2);
}
