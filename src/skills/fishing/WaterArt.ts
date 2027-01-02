import type Phaser from 'phaser';
import type { Pt, Rect } from '../../isles/IslesTypes';
import { drawFish } from '../../isles/art/FishArt';
import { drawMat } from '../MatArt';
import { dim, lit } from '../../isles/art/IsleArt';
import { GRADES } from './Grades';
import { gusting, gustIn } from './Reel';
import type { Landed } from '../../isles/trades/Catch';

/** What lies on the water itself: the wind over cloud, moonlight, ripples in sand, a Snatcher's trail, bait, a net, and the catch held up. */

type G = Phaser.GameObjects.Graphics;

export function drawWind(g: G, s: Rect, t: number): void {
  const blow = gusting(t), k = blow ? 1 : Math.max(0, 1 - gustIn(t) / 1.1) * 0.45;
  if (k <= 0) return;
  for (let i = 0; i < 16; i++) {
    const q = (t * (blow ? 1.1 : 0.5) + i * 0.137) % 1, y = s.y + ((i * 67) % 100) / 100 * s.h, x = s.x - 60 + q * (s.w + 120), l = blow ? 62 : 26, a = k * 0.65 * Math.sin(q * Math.PI);
    for (const [w, c] of [[4.6, 0x7a9ad0], [2, 0xffffff]]) { g.lineStyle(i % 3 ? w : w * 1.5, c, c === 0xffffff ? a * 1.5 : a * 0.9); g.beginPath(); g.moveTo(x - l, y + Math.sin(x / 40) * 5); g.lineTo(x - l * 0.4, y - 3 + Math.sin(x / 40) * 5); g.lineTo(x, y); if (i % 3 === 0) g.arc(x, y - 9, 9, Math.PI / 2, -Math.PI * 0.7, true); g.strokePath(); }
  }
}

/** Pools of moonlight sliding over night water. */
export interface Glade { x: number; y: number; r: number; a: number }
export function drawGlades(g: G, list: readonly Glade[], t: number, hidden: boolean): void {
  for (const m of list) { const k = hidden ? 0.35 : 1; for (let i = 0; i < 4; i++) { g.fillStyle(i === 3 ? 0xffffff : 0xfff2c0, (i === 3 ? 0.13 : 0.09) * k); g.fillEllipse(m.x, m.y, m.r * 2 * (1 - i * 0.2), m.r * 1.24 * (1 - i * 0.2)); } g.lineStyle(1.6, 0xffe08a, 0.55 * k); g.strokeEllipse(m.x, m.y, m.r * 2, m.r * 1.24); for (let i = 0; i < 5; i++) { const a = i * 1.3 + m.a, q = 0.5 + Math.sin(t * 3 + i * 2) * 0.5; g.fillStyle(0xffffff, 0.75 * q * k); g.fillEllipse(m.x + Math.cos(a) * m.r * 0.6, m.y + Math.sin(a) * m.r * 0.34, 11 * q, 2); } }
}

export function drawRipple(g: G, x: number, y: number, age: number, size: number, tint: number): void {
  for (let i = 0; i < 2; i++) { const q = Math.min(1, age / 1.1 + i * 0.22); g.lineStyle(2.6 * (1 - q) + 0.3, dim(tint, 0.4), 0.9 * (1 - q)); g.strokeEllipse(x, y + 1.5, size * (0.6 + q * 2.4), size * (0.34 + q * 1.3)); g.lineStyle(1.6 * (1 - q) + 0.3, lit(tint, 0.6), 1 - q); g.strokeEllipse(x, y, size * (0.6 + q * 2.4), size * (0.34 + q * 1.3)); }
}

/** A thief on the move: a dark shape with a wake, and bubbles where it has been. `tag`: a red flag on a wire. */
export function drawLurker(g: G, x: number, y: number, a: number, t: number, size: number, trail: readonly Pt[], tag: boolean, ink: number): void {
  trail.forEach((p, i) => { const k = i / Math.max(1, trail.length); g.fillStyle(0xffffff, 0.12 + 0.5 * k); g.fillCircle(p.x + Math.sin(i * 5) * 7, p.y + Math.cos(i * 3) * 4, 1.5 + k * 2.4); if (i % 3 === 0) { g.lineStyle(1.3, 0xffffff, 0.3 * k); g.strokeEllipse(p.x, p.y, 16 + (1 - k) * 20, 7 + (1 - k) * 8); } });
  const ca = Math.cos(a), sa = Math.sin(a), at = (u: number, v: number): [number, number] => [x + (u * ca - v * sa) * size, y + (u * sa + v * ca) * size * 0.72];
  for (const [grow, al] of [[1.25, 0.2], [1, 0.5]]) { g.fillStyle(ink, al); for (let i = 0; i < 9; i++) { const u = 0.9 - i * 0.22, w = (i < 3 ? 0.5 + i * 0.08 : 0.68 - (i - 3) * 0.1) * grow, [px, py] = at(u, Math.sin(t * 4 - i * 0.6) * 0.05 * i); g.fillEllipse(px, py, size * w * 1.5, size * w * 1.15); } const s = Math.sin(t * 4 - 5) * 0.3, [p, q] = at(-0.85, s * 0.5), [u1, v1] = at(-1.35, 0.42 + s), [u2, v2] = at(-1.35, -0.42 + s); g.fillTriangle(p, q, u1, v1, u2, v2); }
  for (const s of [-1, 1]) { const [px, py] = at(0.62, s * 0.3); g.fillStyle(0xffe8a0, 0.75 + Math.sin(t * 3) * 0.2); g.fillCircle(px, py, size * 0.085); }
  if (tag) { const [px, py] = at(-0.1, 0); g.lineStyle(2, 0xe8e0d0, 1); g.lineBetween(px, py, px + 3, py - size * 0.8); g.fillStyle(0xff4a3a, 1); g.fillTriangle(px + 3, py - size * 0.8, px + 3 + size * 0.5, py - size * 0.64 + Math.sin(t * 6) * 2, px + 3, py - size * 0.46); }
}

/** Crumbs going down, in the colour of what was thrown. */
export function drawBait(g: G, x: number, y: number, age: number, c: number, left: number): void {
  const k = Math.min(1, age * 2.4);
  g.lineStyle(2, c, 0.55); g.strokeEllipse(x, y, 64 * k + Math.sin(age * 2) * 3, 32 * k); g.fillStyle(c, 0.14); g.fillEllipse(x, y, 62 * k, 31 * k);
  for (let i = 0; i < 16; i++) { const a = i * 2.39, d = Math.sqrt(i / 16) * 30 * k, sink = (age * 0.3 + i * 0.07) % 1; g.fillStyle(i % 3 ? c : lit(c, 0.5), 1 - sink * 0.7); g.fillCircle(x + Math.cos(a) * d + Math.sin(age * 2 + i) * 2, y + Math.sin(a) * d * 0.5 + sink * 3, 2.6 * (1 - sink * 0.5)); }
  for (let i = 1; i < left; i++) { g.fillStyle(lit(c, 0.3), 1); g.fillCircle(x - 6 + i * 8, y - 24, 3); }
}

/** A ring of cord and lead weights coming down over the water, or lying on it with floats. */
export function drawNet(g: G, x: number, y: number, r: number, t: number, floats: boolean): void {
  g.lineStyle(1.2, 0xe8e0c8, 0.7); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + (floats ? 0 : t * 1.5); g.lineBetween(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6); } for (const q of [0.35, 0.68, 1]) { g.lineStyle(q === 1 ? 2.6 : 1.2, 0xe8e0c8, q === 1 ? 1 : 0.7); g.strokeEllipse(x, y, r * 2 * q, r * 1.2 * q); }
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + (floats ? 0 : t * 1.5), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.6 + (floats ? Math.sin(t * 2 + i) * 1.5 : 0); g.fillStyle(floats ? (i % 2 ? 0xff8a3a : 0xffffff) : 0x6a6a74, 1); g.fillCircle(px, py, floats ? 4 : 2.8); }
}

/** The fish, held up over the water with its grade behind it. `k` 0 to 1 is how far it has risen. */
export function drawCatch(g: G, l: Landed, x: number, y: number, k: number, t: number): void {
  const c = GRADES[l.grade].color, pop = k < 1 ? k * (1.7 - 0.7 * k) : 1, R = 40 * pop, spin = t * 0.5;
  if (l.grade || l.fish.legend) { const rays = l.fish.legend ? 16 : 6 + l.grade * 2; for (let i = 0; i < rays; i++) { const a = spin + i / rays * Math.PI * 2, q = R * (1.7 + (i % 2) * 0.5 + l.grade * 0.12); g.fillStyle(l.fish.legend ? 0xffd86a : c, 0.28); g.fillTriangle(x + Math.cos(a - 0.1) * R * 0.5, y + Math.sin(a - 0.1) * R * 0.5, x + Math.cos(a + 0.1) * R * 0.5, y + Math.sin(a + 0.1) * R * 0.5, x + Math.cos(a) * q, y + Math.sin(a) * q); } }
  g.fillStyle(0x0c1820, 0.8); g.fillCircle(x, y, R * 1.24); g.lineStyle(l.grade ? 6 : 3, dim(c, 0.35), 1); g.strokeCircle(x, y, R * 1.24); g.lineStyle(l.grade ? 3.4 : 1.6, c, 1); g.strokeCircle(x, y, R * 1.24);
  for (let i = 0; i < l.grade; i++) { const a = -Math.PI / 2 + (i - (l.grade - 1) / 2) * 0.42, px = x + Math.cos(a) * R * 1.24, py = y + Math.sin(a) * R * 1.24; star(g, px, py, 9.5 * pop, 0x1a1008); star(g, px, py, 7.4 * pop, c); }
  drawFish(g, l.fish, x, y, 34 * pop * Math.min(1.15, 0.75 + l.size / l.fish.size[1] * 0.3), t);
  if (l.grade === 4) for (let i = 0; i < 6; i++) { const q = (t * 0.7 + i / 6) % 1, a = i * 2.4; g.fillStyle(0xffffff, 1 - q); star4(g, x + Math.cos(a) * R * 1.1, y + Math.sin(a) * R * 1.1 - q * 10, 6 * Math.sin(q * Math.PI)); }
}
export function star(g: G, x: number, y: number, r: number, c: number): void { g.fillStyle(c, 1); g.fillPoints(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; return { x: x + Math.cos(a) * q, y: y + Math.sin(a) * q }; }), true); }
function star4(g: G, x: number, y: number, r: number): void { g.fillTriangle(x - r, y, x + r, y, x, y - r * 0.3); g.fillTriangle(x - r, y, x + r, y, x, y + r * 0.3); g.fillTriangle(x, y - r, x, y + r, x - r * 0.3, y); g.fillTriangle(x, y - r, x, y + r, x + r * 0.3, y); }

/** A coin in the air: gold on one side, and nothing at all on the other. */
export function drawStake(g: G, x: number, y: number, k: number, won: boolean | null): void {
  const h = Math.sin(Math.min(1, k) * Math.PI) * 78, w = Math.abs(Math.cos(k * 17)), face = won ?? Math.cos(k * 17) > 0, cy = y - h;
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + 18, 40, 10); g.fillStyle(0x3a2408, 1); g.fillEllipse(x, cy, 46 * Math.max(0.12, w) + 5, 51); g.fillStyle(face ? 0xffcc3a : 0x8a8a96, 1); g.fillEllipse(x, cy, 46 * Math.max(0.1, w), 46);
  if (w > 0.35) { g.fillStyle(face ? 0xfff0a8 : 0xb8b8c4, 1); g.fillEllipse(x, cy, 34 * w, 34); if (face) star(g, x, cy, 13 * w, 0xc8861a); else { g.lineStyle(4, 0x5a5a66, 1); g.lineBetween(x - 9 * w, cy - 9, x + 9 * w, cy + 9); g.lineBetween(x + 9 * w, cy - 9, x - 9 * w, cy + 9); } }
}

/** The line's weight going down beside the float, with the big ones' depth marked. */
export function drawSounding(g: G, x: number, y: number, depth: number, most: number, marks: readonly number[], t: number): void {
  const h = 96, px = x + 26;
  g.fillStyle(0x06121c, 0.75); g.fillRoundedRect(px - 7, y - 12, 26, h + 24, 9); for (let i = 0; i < 8; i++) { g.fillStyle(dim(0x4aa0d8, i * 0.11), 0.9); g.fillRect(px, y + i * h / 8, 11, h / 8 + 0.5); }
  if (most < 1) { g.fillStyle(0x000000, 0.6); g.fillRect(px, y + h * most, 11, h * (1 - most)); }
  for (const m of marks) { g.fillStyle(0xffe8a0, 0.9); g.fillEllipse(px + 5.5, y + m * h, 9, 4.4); g.fillTriangle(px + 9, y + m * h, px + 13, y + m * h - 3, px + 13, y + m * h + 3); }
  const dy = y + depth * h; g.lineStyle(2, 0xffffff, 1); g.lineBetween(px + 5.5, y - 6, px + 5.5, dy); g.fillStyle(0xffffff, 1); g.fillCircle(px + 5.5, dy, 5); g.fillStyle(0xd83a2a, 1); g.fillCircle(px + 5.5, dy, 3 + Math.sin(t * 8) * 0.5);
}

/** Things flying from the water into your hands. */
export interface Flyer { mat: string; x: number; y: number; t: number; lag: number }
export function drawFlyers(g: G, list: readonly Flyer[], to: Pt, now: number): void {
  for (const f of list) { const k = Math.max(0, Math.min(1, (now - f.t - f.lag) / 0.62)); if (k <= 0 || k >= 1) continue; const e = k * k * (3 - 2 * k), x = f.x + (to.x - f.x) * e, y = f.y + (to.y - f.y) * e - Math.sin(k * Math.PI) * 54; g.fillStyle(0xffffff, 0.25); g.fillCircle(x, y, 12 * (1 - k * 0.5)); drawMat(g, f.mat, x, y, 9); }
}
