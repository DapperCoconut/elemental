import type { AreaPainter, Pt, Rect } from '../../IslesTypes';
import { dim, type G, lit, mixC, shadow } from '../../art/IsleArt';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../../elements/kits/ElementVisuals';
import { drawMat } from '../../../skills/MatArt';

/**
 * What Lotterhaven's courts work with: two gardens, the Undervault's yard, the banks of the Baize Pond and the Lethe, and the War
 * Court's dock. Nearly all of it was on a gaming table first. Each court passes its own colours in. Everything stands on its (x, y).
 */

type Piece = NonNullable<AreaPainter['pieces']>[number];
const INK = 0x14100e;
const IVORY = 0xf3ebd6, GILT = 0xd8a636, RED = 0xc42a38, BAIZE = 0x2f7d4a;
const at = (x: number, y: number, w: number, h: number, draw: Piece['draw']): Piece => ({ x, y, w, h, draw });

const poly = (g: G, pts: Pt[], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts as Phaser.Geom.Point[], true); };
function block(g: G, x: number, y: number, w: number, h: number, c: number, r = 2): void {
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 1);
  g.fillStyle(c, 1); g.fillRoundedRect(x, y, w, h, r);
  g.fillStyle(lit(c, 0.26), 0.8); g.fillRect(x + 2, y + 1, Math.max(1, w - 4), Math.max(1.5, Math.min(3.5, h * 0.18)));
}
function bar(g: G, a: Pt, b: Pt, w: number, c: number): void {
  g.lineStyle(w + 3.4, INK, 1); g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(w, c, 1); g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(Math.max(1, w * 0.3), lit(c, 0.3), 0.8); g.lineBetween(a.x - w * 0.2, a.y - w * 0.2, b.x - w * 0.2, b.y - w * 0.2);
}

// ── Garden plots ───────────────────────────────────────────────────────

/** Turned earth with a worn path between its rows, feathered into whatever it was dug out of. For the ground layer. */
export function plot(g: G, r: Rect, soil: number, path: number, sprig: number, rng: () => number): void {
  for (const [k, c] of [[14, dim(soil, 0.5)], [7, dim(soil, 0.28)], [0, soil]] as const) {
    g.fillStyle(c, k ? 0.55 : 1); g.fillRoundedRect(r.x - k, r.y - k * 0.7, r.w + k * 2, r.h + k * 1.4, 22);
  }
  for (let y = r.y + 14; y < r.y + r.h - 8; y += 12) {
    g.lineStyle(3, dim(soil, 0.22), 0.75); g.beginPath(); g.moveTo(r.x + 14, y);
    for (let x = r.x + 14; x < r.x + r.w - 12; x += 22) g.lineTo(x, y + Math.sin(x * 0.07 + y) * 2.2);
    g.strokePath();
  }
  for (let i = 0; i < r.w * r.h / 380; i++) { g.fillStyle(rng() < 0.5 ? lit(soil, 0.14) : dim(soil, 0.32), 0.8); g.fillEllipse(r.x + 12 + rng() * (r.w - 24), r.y + 8 + rng() * (r.h - 16), 3 + rng() * 5, 2 + rng() * 2); }
  const mid = r.y + r.h / 2;
  for (let x = r.x + 18; x < r.x + r.w - 12; x += 26) { const px = x + rng() * 8, py = mid - 4 + rng() * 8; g.fillStyle(dim(path, 0.4), 0.8); g.fillEllipse(px, py + 2, 23, 11); g.fillStyle(path, 1); g.fillEllipse(px, py, 21, 9); g.fillStyle(lit(path, 0.22), 0.7); g.fillEllipse(px - 3, py - 1.5, 10, 3); }
  for (let i = 0; i < 34; i++) {
    const side = rng() < 0.5, x = side ? r.x + rng() * r.w : rng() < 0.5 ? r.x - 3 : r.x + r.w + 3, y = side ? (rng() < 0.5 ? r.y : r.y + r.h + 3) : r.y + rng() * r.h;
    for (const a of [-0.6, 0, 0.6]) { g.lineStyle(1.8, mixC(sprig, 0xffffff, rng() * 0.2), 0.9); g.lineBetween(x, y, x + Math.sin(a) * 8, y - 9 * Math.cos(a)); }
  }
}

/** One domino standing on its end, feet on y. */
function domino(g: G, x: number, y: number, h: number, a: number, b: number, tilt = 0): void {
  const w = h * 0.52, q = (px: number, py: number): Pt => ({ x: x + px + tilt * (-py / h), y: y + py });
  poly(g, [q(-w / 2 - 2, 2), q(w / 2 + 2, 2), q(w / 2 + 2, -h - 2), q(-w / 2 - 2, -h - 2)], INK);
  poly(g, [q(-w / 2, 0), q(w / 2, 0), q(w / 2, -h), q(-w / 2, -h)], 0x26242e); poly(g, [q(-w / 2 + 1, -h + 3), q(w / 2 - 1, -h + 3), q(w / 2 - 1, -h), q(-w / 2 + 1, -h)], 0x54515f);
  const m = q(0, -h / 2); g.lineStyle(1.3, GILT, 0.9); g.lineBetween(m.x - w * 0.36, m.y, m.x + w * 0.36, m.y);
  [[a, -h * 0.75], [b, -h * 0.25]].forEach(([n, cy]) => { for (const [dx, dy] of PIPS[n]) { const c = q(dx * w * 0.25, cy + dy * h * 0.13); g.fillStyle(IVORY, 1); g.fillCircle(c.x, c.y, h * 0.052); } });
}
const PIPS: readonly (readonly [number, number][])[] = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];

/** A fence of dominoes, `w` wide, set close enough to worry about. Every eleventh or so leans on its neighbour. */
export const dominoes = (x: number, y: number, w: number): Piece => at(x + w / 2, y, w + 30, 50, (g, rng) => {
  shadow(g, x + w / 2, y + 1, w, 8, 0.28); const n = Math.max(2, Math.round(w / 21));
  for (let i = 0; i <= n; i++) domino(g, x + w * i / n, y, 29 + (i % 2) * 2, Math.floor(rng() * 7), Math.floor(rng() * 7), rng() < 0.1 ? 7 : 0);
});

export interface DealerLook { coat: number; visor: number; bird: number }
/** A scarecrow dressed as a dealer, a straw fist full of cards, and the magpie who is winning. */
export const scareDealer = (x: number, y: number, o: DealerLook): Piece => at(x, y, 120, 120, (g, rng) => {
  shadow(g, x, y + 2, 46, 10, 0.3);
  bar(g, { x, y }, { x, y: y - 66 }, 5, 0x6e4c2c); bar(g, { x: x - 34, y: y - 52 }, { x: x + 34, y: y - 52 }, 4.5, 0x7c5832);
  for (const q of [-1, 1]) { block(g, q < 0 ? x - 34 : x + 12, y - 59, 22, 13, IVORY, 4); g.fillStyle(0x24222a, 1); g.fillRect(x + q * 27 - 2, y - 60, 4, 15); }
  const coat = [{ x: x - 16, y: y - 62 }, { x: x + 16, y: y - 62 }, { x: x + 18, y: y - 24 }, { x: x + 8, y: y - 14 }, { x, y: y - 22 }, { x: x - 8, y: y - 14 }, { x: x - 18, y: y - 24 }];
  poly(g, coat.map((p) => ({ x: x + (p.x - x) * 1.14, y: y - 38 + (p.y - y + 38) * 1.09 })), INK); poly(g, coat, o.coat);
  poly(g, [{ x: x - 7, y: y - 62 }, { x: x + 7, y: y - 62 }, { x, y: y - 42 }], IVORY); poly(g, [{ x: x - 16, y: y - 62 }, { x: x - 7, y: y - 62 }, { x: x - 1, y: y - 40 }, { x: x - 14, y: y - 30 }], dim(o.coat, 0.2));
  poly(g, [{ x: x - 8, y: y - 64 }, { x: x - 8, y: y - 55 }, { x, y: y - 59 }, { x: x + 8, y: y - 55 }, { x: x + 8, y: y - 64 }, { x, y: y - 60 }], RED);
  for (let i = 0; i < 3; i++) { g.fillStyle(GILT, 1); g.fillCircle(x + 4, y - 37 + i * 7, 2); }
  for (const q of [-1, 1]) for (let i = 0; i < 5; i++) { g.lineStyle(2, mixC(0xe8cc74, 0x8a6a2a, rng() * 0.5), 1); g.lineBetween(x + q * 33, y - 52, x + q * (40 + rng() * 5), y - 58 + i * 3.2); }
  for (let i = 0; i < 4; i++) { const a = -0.5 + i * 0.32, cx = x + 42 + Math.sin(a) * 12, cy = y - 58 - Math.cos(a) * 12, ux = Math.cos(a), uy = Math.sin(a), c = (k: number, l: number): Pt => ({ x: cx + ux * k - uy * l, y: cy + uy * k + ux * l }); poly(g, [c(-6.5, -9.5), c(6.5, -9.5), c(6.5, 9.5), c(-6.5, 9.5)], INK); poly(g, [c(-5, -8), c(5, -8), c(5, 8), c(-5, 8)], IVORY); g.fillStyle(i % 2 ? 0x24222a : RED, 1); g.fillCircle(cx, cy, 2.4); }
  drawCritterOrb(g, x, y - 77, 15, 0xd8b06a, 1);
  for (const q of [-1, 1]) { g.fillStyle(INK, 1); g.fillCircle(x + q * 6, y - 77, 3.6); g.fillStyle(IVORY, 1); g.fillCircle(x + q * 6, y - 77, 1.1); }
  g.lineStyle(2, INK, 1); g.beginPath(); g.moveTo(x - 7, y - 68); for (let i = 1; i <= 6; i++) g.lineTo(x - 7 + i * 2.4, y - 68 + (i % 2 ? 3 : 0)); g.strokePath();
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 87, 42, 12); g.fillStyle(o.visor, 1); g.fillEllipse(x, y - 88, 38, 9); g.fillStyle(0xffffff, 0.35); g.fillEllipse(x - 7, y - 89.5, 14, 2.6); block(g, x - 14, y - 95, 28, 6, 0x24222a);
  magpie(g, x - 30, y - 57, o.bird);
});

/** A magpie, feet on y, with something shiny it should not have. */
export function magpie(g: G, x: number, y: number, c = 0x2c3350, prize = GILT): void {
  const r = 9;
  poly(g, [{ x: x - r * 0.5, y: y - r }, { x: x - r * 2.5, y: y + r * 0.3 }, { x: x - r * 2.1, y: y + r * 0.75 }, { x: x - r * 0.3, y: y - r * 0.3 }], 0x2f6a78);
  for (const q of [-1, 1]) drawCritterBall(g, x + q * 3.4, y - 1.5, 2.4, 0x4a4650, 1);
  drawCritterOrb(g, x, y - r * 1.15, r, c, 1); g.fillStyle(0xf6f2ea, 1); g.fillEllipse(x + 1, y - r * 0.62, r * 1.15, r * 0.8); g.fillEllipse(x - r * 0.7, y - r * 1.1, r * 0.5, r * 0.9);
  poly(g, [{ x: x + r * 0.7, y: y - r * 1.6 }, { x: x + r * 1.8, y: y - r * 1.15 }, { x: x + r * 0.7, y: y - r * 0.95 }], 0x3a3640);
  drawCritterEyes(g, x, y - r * 1.25, r, 0, 1); drawCritterGlint(g, x, y - r * 1.15, r, 0.7); drawCritterBall(g, x + r * 1.95, y - r * 1.05, 2.8, prize, 1);
}

/** Spade, croupier's rake and billiard cue on a rail, with a cloth over the end. */
export const toolRail = (x: number, y: number, wood: number): Piece => at(x, y, 110, 76, (g) => {
  shadow(g, x, y + 2, 78, 10, 0.28); const steel = 0xb8c2cc;
  for (const q of [-1, 1]) { block(g, x + q * 34 - 3, y - 46, 6, 48, dim(wood, 0.2)); drawCritterBall(g, x + q * 34, y - 49, 4, GILT, 1); } bar(g, { x: x - 38, y: y - 42 }, { x: x + 38, y: y - 42 }, 4, wood);
  bar(g, { x: x - 24, y: y - 50 }, { x: x - 22, y: y - 18 }, 3, 0xa87a4a); poly(g, [{ x: x - 29, y: y - 19 }, { x: x - 15, y: y - 19 }, { x: x - 16, y: y - 6 }, { x: x - 22, y }, { x: x - 28, y: y - 6 }], INK); poly(g, [{ x: x - 27, y: y - 17 }, { x: x - 17, y: y - 17 }, { x: x - 18, y: y - 7 }, { x: x - 22, y: y - 3 }, { x: x - 26, y: y - 7 }], steel);
  bar(g, { x: x - 2, y: y - 62 }, { x: x - 2, y: y - 9 }, 3, 0x24222a); block(g, x - 15, y - 10, 26, 7, 0x8a4a2a); g.fillStyle(GILT, 1); g.fillRect(x - 15, y - 4, 26, 2);
  bar(g, { x: x + 14, y: y - 66 }, { x: x + 17, y: y - 2 }, 2.6, 0xe0c088); g.fillStyle(0x4a80c0, 1); g.fillRect(x + 12.4, y - 69, 3.6, 4); bar(g, { x: x + 16.3, y: y - 18 }, { x: x + 17, y: y - 2 }, 3.4, 0x5e2a1a);
  poly(g, [{ x: x + 23, y: y - 45 }, { x: x + 33, y: y - 45 }, { x: x + 34, y: y - 20 }, { x: x + 28, y: y - 24 }, { x: x + 22, y: y - 19 }], dim(BAIZE, 0.2)); poly(g, [{ x: x + 24, y: y - 45 }, { x: x + 29, y: y - 45 }, { x: x + 28, y: y - 25 }, { x: x + 23, y: y - 21 }], BAIZE);
});

/** Compost in the bowl of a roulette wheel, tipped off the House's cart. A snail has put everything on it. */
export const wheelCompost = (x: number, y: number, heap: number): Piece => at(x, y, 96, 84, (g, rng) => {
  shadow(g, x, y + 3, 72, 13, 0.3);
  for (const q of [-1, 0, 1]) bar(g, { x: x + q * 22, y: y - 20 }, { x: x + q * 30, y }, 4.5, 0x4a2418);
  for (let i = 0; i < 30; i++) { const a = rng() * 3.14, r = rng() * 25; g.fillStyle([heap, dim(heap, 0.3), 0x7a8a3a, 0xb0783a][i % 4], 1); g.fillEllipse(x + Math.cos(a) * r * 1.15, y - 32 - Math.sin(a) * r * 0.75, 11, 7); }
  for (let i = 0; i < 3; i++) { g.fillStyle([RED, IVORY, 0x3a6ac0][i], 1); g.fillEllipse(x - 20 + i * 11, y - 43 - i * 3, 8, 4.5); }
  g.fillStyle(INK, 1); g.slice(x, y - 31, 41, 0, Math.PI, false); g.fillPath(); g.fillStyle(0x6a2e1c, 1); g.slice(x, y - 31, 38, 0, Math.PI, false); g.fillPath(); g.fillStyle(0x8e4630, 0.8); g.slice(x, y - 31, 38, Math.PI * 0.72, Math.PI, false); g.fillPath();
  g.fillStyle(INK, 1); g.fillRect(x - 42, y - 36, 84, 11); for (let i = 0; i < 13; i++) { g.fillStyle(i === 6 ? 0x2e9a5a : i % 2 ? RED : 0x26242e, 1); g.fillRect(x - 40 + i * 6.2, y - 34, 5.4, 7); } g.fillStyle(GILT, 1); g.fillRect(x - 42, y - 37, 84, 2.4);
  drawCritterBall(g, x + 8, y - 50, 5, 0xe8c8a0, 1); drawCritterBall(g, x + 22, y - 49, 3.4, 0xe8c8a0, 1); drawCritterOrb(g, x + 20, y - 57, 9.5, 0xc86a4a, 1); g.lineStyle(1.8, 0x7a3020, 0.9); g.beginPath(); for (let i = 0; i < 20; i++) { const a = i * 0.6, r = 7.5 - i * 0.36; if (i) g.lineTo(x + 20 + Math.cos(a) * r, y - 57 + Math.sin(a) * r); else g.moveTo(x + 27.5, y - 57); } g.strokePath(); drawCritterEyes(g, x + 7, y - 54, 6, -1.6, 1);
});

/** A leather dice-cup as tall as a child, full of rain. The dice are at the bottom. They have been there since spring. */
export const diceCup = (x: number, y: number, leather: number, water = 0x7ac0d8): Piece => at(x, y, 80, 66, (g) => {
  shadow(g, x + 4, y + 2, 60, 11, 0.3);
  poly(g, [{ x: x - 24, y: y - 48 }, { x: x + 24, y: y - 48 }, { x: x + 19, y: y + 2 }, { x: x - 19, y: y + 2 }], INK); poly(g, [{ x: x - 22, y: y - 47 }, { x: x + 22, y: y - 47 }, { x: x + 17, y }, { x: x - 17, y }], leather); poly(g, [{ x: x - 20, y: y - 46 }, { x: x - 12, y: y - 46 }, { x: x - 10, y: y - 1 }, { x: x - 15, y: y - 1 }], lit(leather, 0.2), 0.7);
  for (const dy of [-40, -8]) { g.lineStyle(3.4, dim(leather, 0.4), 1); g.lineBetween(x - 21 - dy * 0.03, y + dy, x + 21 + dy * 0.03, y + dy); for (let i = 0; i < 7; i++) { g.fillStyle(GILT, 1); g.fillCircle(x - 17 + i * 5.7, y + dy, 1.3); } }
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 48, 50, 15); g.fillStyle(lit(leather, 0.12), 1); g.fillEllipse(x, y - 48, 46, 12); g.fillStyle(water, 1); g.fillEllipse(x, y - 47, 39, 9); g.fillStyle(0xffffff, 0.55); g.fillEllipse(x - 7, y - 48, 13, 2.6);
  block(g, x + 26, y - 13, 13, 13, IVORY, 3); for (const [dx, dy] of [[-3, -3], [0, 0], [3, 3]]) { g.fillStyle(INK, 1); g.fillCircle(x + 32.5 + dx, y - 6.5 + dy, 1.5); }
});

/** A hatful of whatever the garden gives, which is how a conjuror would take it home. */
export const hatful = (x: number, y: number, tops: readonly number[], band = RED): Piece => at(x, y, 60, 52, (g) => {
  shadow(g, x, y + 2, 46, 9, 0.3);
  tops.forEach((c, i) => { const bx = x - 13 + i * 26 / Math.max(1, tops.length - 1), h = 31 + (i % 2) * 5; g.lineStyle(2, 0x4a8a4a, 1); g.lineBetween(bx, y - 22, bx, y - h); drawCritterBall(g, bx, y - h - 1, 5.2, c, 1); });
  poly(g, [{ x: x - 19, y: y - 26 }, { x: x + 19, y: y - 26 }, { x: x + 15, y: y + 2 }, { x: x - 15, y: y + 2 }], INK); poly(g, [{ x: x - 17, y: y - 25 }, { x: x + 17, y: y - 25 }, { x: x + 13, y }, { x: x - 13, y }], 0x2c2a36); poly(g, [{ x: x - 17, y: y - 20 }, { x: x + 17, y: y - 20 }, { x: x + 16, y: y - 13 }, { x: x - 16, y: y - 13 }], band);
  g.lineStyle(7, INK, 1); g.lineBetween(x - 23, y - 25, x + 23, y - 25); g.lineStyle(4, 0x3e3b4a, 1); g.lineBetween(x - 23, y - 25.6, x + 23, y - 25.6);
});

/** A wheelbarrow with something in it. */
export const barrow = (x: number, y: number, body: number, load: number, top?: number): Piece => at(x, y, 100, 60, (g, rng) => {
  shadow(g, x, y + 2, 70, 11, 0.3);
  bar(g, { x: x + 42, y: y - 21 }, { x: x - 22, y: y - 9 }, 3.6, 0x7a5430); bar(g, { x: x + 20, y: y - 14 }, { x: x + 22, y }, 3.6, 0x7a5430);
  for (let i = 0; i < 11; i++) { const a = i / 10; g.fillStyle(dim(load, 0.35), 1); g.fillCircle(x - 20 + a * 38, y - 27 - Math.sin(a * 3.14) * 11, 8); g.fillStyle(mixC(load, 0xffffff, rng() * 0.2), 1); g.fillCircle(x - 20 + a * 38, y - 28 - Math.sin(a * 3.14) * 11, 6); }
  if (top !== undefined) for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6; g.fillStyle(top, 1); g.fillCircle(x - 18 + a * 34, y - 35 - Math.sin(a * 3.14) * 9, 3.6); g.fillStyle(0xffffff, 0.5); g.fillCircle(x - 19 + a * 34, y - 36.4 - Math.sin(a * 3.14) * 9, 1.3); }
  poly(g, [{ x: x - 32, y: y - 29 }, { x: x + 28, y: y - 29 }, { x: x + 18, y: y - 8 }, { x: x - 20, y: y - 8 }], INK); poly(g, [{ x: x - 28, y: y - 27 }, { x: x + 25, y: y - 27 }, { x: x + 16, y: y - 10 }, { x: x - 18, y: y - 10 }], body); g.fillStyle(lit(body, 0.25), 0.8); g.fillRect(x - 27, y - 27, 51, 3);
  drawCritterBall(g, x - 27, y - 8, 9, 0x6a5440, 1); g.fillStyle(0xd0d4dc, 1); g.fillCircle(x - 27, y - 8, 2.6);
});

// ── The mine yard ──────────────────────────────────────────────────────

/** What the Undervault gave up that nobody could spend. Somebody missed a bit. */
export const spoil = (x: number, y: number, w: number, rock: number, ores: readonly string[]): Piece => at(x, y, w + 30, w * 0.5 + 24, (g, rng) => {
  shadow(g, x, y + 3, w * 1.1, 17, 0.32); const h = w * 0.42;
  for (let row = 5; row >= 0; row--) {
    const ww = w * (1 - row * 0.155), n = Math.max(2, Math.round(ww / 15));
    for (let i = 0; i < n; i++) { const px = x - ww / 2 + ww * (i + 0.5) / n + (rng() - 0.5) * 6, py = y - row * h / 6 - 4, r = 8 + rng() * 6, c = mixC(rock, rng() < 0.5 ? 0x000000 : 0xffffff, rng() * 0.2); g.fillStyle(INK, 1); g.fillEllipse(px, py + 1, r * 2.1, r * 1.7); g.fillStyle(c, 1); g.fillEllipse(px, py, r * 1.8, r * 1.4); g.fillStyle(lit(c, 0.3), 0.7); g.fillEllipse(px - r * 0.3, py - r * 0.35, r * 0.8, r * 0.35); }
  }
  ores.forEach((m, i) => drawMat(g, m, x - w * 0.26 + i * w * 0.5 / Math.max(1, ores.length - 1), y - h * (0.28 + (i % 2) * 0.3), 9));
});
/** Cut pit props, stacked with their ends showing, and a saw left in one. */
export const propStack = (x: number, y: number, wood: number): Piece => at(x, y, 120, 70, (g) => {
  shadow(g, x, y + 3, 96, 14, 0.3);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) { const px = x - 36 + i * 18 + r * 9, py = y - 8 - r * 15; g.fillStyle(INK, 1); g.fillCircle(px, py, 10.4); g.fillStyle(dim(wood, 0.3), 1); g.fillCircle(px, py, 8.8); g.fillStyle(lit(wood, 0.25), 1); g.fillCircle(px, py, 6.6); g.lineStyle(1.2, dim(wood, 0.1), 1); g.strokeCircle(px, py, 4.2); g.strokeCircle(px, py, 1.9); }
  for (const s of [-1, 1]) block(g, x + s * 50 - 2.5, y - 36, 5, 38, dim(wood, 0.35));
  poly(g, [{ x: x - 20, y: y - 47 }, { x: x + 22, y: y - 54 }, { x: x + 23, y: y - 44 }, { x: x - 19, y: y - 42 }], 0xb8c2cc); block(g, x + 20, y - 57, 10, 15, 0xa04a3a, 3);
});
/** A tub on the rails, heaped. */
export const oreTub = (x: number, y: number, body: number, ore: string, critter?: number): Piece => at(x, y, 80, 76, (g) => {
  shadow(g, x, y + 4, 62, 12, 0.32);
  if (critter !== undefined) toad(g, x + 1, y - 35, critter); else for (let i = 0; i < 5; i++) drawMat(g, ore, x - 18 + i * 9, y - 32 - (i % 2) * 7, 9);
  poly(g, [{ x: x - 30, y: y - 33 }, { x: x + 30, y: y - 33 }, { x: x + 23, y: y - 7 }, { x: x - 23, y: y - 7 }], INK); poly(g, [{ x: x - 27, y: y - 31 }, { x: x + 27, y: y - 31 }, { x: x + 21, y: y - 9 }, { x: x - 21, y: y - 9 }], body); g.fillStyle(lit(body, 0.3), 0.8); g.fillRect(x - 27, y - 31, 54, 3);
  drawMat(g, ore, x, y - 19, 8); for (const s of [-1, 1]) { drawCritterBall(g, x + s * 14, y - 3, 6.5, 0x5a5a62, 1); g.fillStyle(0xd0d4dc, 1); g.fillCircle(x + s * 14, y - 3, 1.8); }
});
/** A toad in a pit lamp, hands over the edge of whatever it is in. The guardian's nephew, by the look of him. */
function toad(g: G, x: number, y: number, c: number): void {
  drawCritterOrb(g, x, y - 7, 17, c, 1); g.fillStyle(lit(c, 0.35), 0.75); g.fillEllipse(x, y + 1, 22, 11);
  for (const q of [-1, 1]) { drawCritterBall(g, x + q * 9, y - 21, 7, c, 1); g.fillStyle(0xffffff, 1); g.fillCircle(x + q * 9, y - 22, 5); g.fillStyle(INK, 1); g.fillEllipse(x + q * 9 + 0.8, y - 21.6, 3, 5.4); }
  g.lineStyle(2, INK, 1); g.beginPath(); g.arc(x, y - 13, 11, 0.5, Math.PI - 0.5, false); g.strokePath();
  for (const [dx, dy] of [[-11, -9], [12, -6], [-6, -1]]) { g.fillStyle(dim(c, 0.28), 1); g.fillCircle(x + dx, y + dy, 2); }
  block(g, x - 4, y - 31, 8, 7, GILT, 2); g.fillStyle(0xfff0b0, 1); g.fillCircle(x, y - 27.5, 2.8); g.fillStyle(0xffe080, 0.2); g.fillCircle(x, y - 27.5, 10);
  for (const q of [-1, 1]) for (const k of [-3, 0, 3]) drawCritterBall(g, x + q * 16 + k, y + 3, 2.7, lit(c, 0.15), 1);
}
/** A narrow railway on the ground. */
export function track(g: G, pts: readonly Pt[], sleeper: number): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
    for (let d = 6; d < l; d += 15) { const x = a.x + ux * d, y = a.y + uy * d; g.lineStyle(6, dim(sleeper, 0.45), 1); g.lineBetween(x - uy * 15, y + ux * 15 + 1, x + uy * 15, y - ux * 15 + 1); g.lineStyle(4, sleeper, 1); g.lineBetween(x - uy * 14, y + ux * 14, x + uy * 14, y - ux * 14); }
    for (const s of [-9, 9]) { g.lineStyle(4, 0x2a2628, 1); g.lineBetween(a.x - uy * s, a.y + ux * s + 1, b.x - uy * s, b.y + ux * s + 1); g.lineStyle(2, 0xa8b0b8, 1); g.lineBetween(a.x - uy * s, a.y + ux * s, b.x - uy * s, b.y + ux * s); }
  }
}

// ── The water's edge ───────────────────────────────────────────────────

/** Nets hung up to dry between poles, with their floats. */
export const netRack = (x: number, y: number, w: number, pole: number, net: number, float = 0xd8503a): Piece => at(x, y, w + 30, 90, (g) => {
  shadow(g, x, y + 2, w, 10, 0.28);
  const l = x - w / 2, r = x + w / 2, sag = (k: number): number => y - 60 + Math.sin(k * Math.PI) * 8, low = (k: number): number => y - 13 - Math.sin(k * 9.4) * 4;
  for (const p of [l, r]) { block(g, p - 3, y - 70, 6, 72, pole); drawCritterBall(g, p, y - 72, 4.5, lit(pole, 0.15), 1); }
  g.lineStyle(1.5, net, 0.85); const n = Math.round(w / 9);
  for (let i = 0; i < n; i++) for (const s of [0, 1]) { const a = (i + s) / n, b = (i + 1 - s) / n; for (let q = 0; q < 4; q++) { const ya = sag(a) + (low(a) - sag(a)) * (q + 0) / 4, yb = sag(b) + (low(b) - sag(b)) * (q + 1) / 4; g.lineBetween(l + w * a, ya, l + w * b, yb); } }
  g.lineStyle(3, dim(net, 0.3), 1); g.beginPath(); g.moveTo(l, sag(0)); for (let i = 1; i <= 12; i++) g.lineTo(l + w * i / 12, sag(i / 12)); g.strokePath();
  for (let i = 1; i < 6; i++) drawCritterBall(g, l + w * i / 6, low(i / 6), 4, i % 2 ? float : 0xf4ecd8, 1);
});

/** Fish hung on a billiard cue over a slow smoke, biggest in the middle. */
export const fishRack = (x: number, y: number, pole: number, fish: readonly number[]): Piece => at(x, y, 120, 80, (g) => {
  shadow(g, x, y + 2, 88, 11, 0.3);
  for (const s of [-1, 1]) { bar(g, { x: x + s * 46, y }, { x: x + s * 37, y: y - 62 }, 4, pole); bar(g, { x: x + s * 30, y }, { x: x + s * 41, y: y - 62 }, 4, dim(pole, 0.15)); }
  bar(g, { x: x - 54, y: y - 56 }, { x: x + 54, y: y - 56 }, 3.6, 0xe0c088); bar(g, { x: x + 30, y: y - 56 }, { x: x + 54, y: y - 56 }, 4.4, 0x5e2a1a); g.fillStyle(0x4a80c0, 1); g.fillRect(x - 57, y - 58, 4, 4);
  fish.forEach((c, i) => { const fx = x - 30 + i * 60 / Math.max(1, fish.length - 1), m = 1 - Math.abs(i / Math.max(1, fish.length - 1) - 0.5) * 0.6, fy = y - 50 + 15 * m; g.lineStyle(1.5, 0xd8c8a0, 1); g.lineBetween(fx, y - 55, fx, fy - 12 * m); g.fillStyle(INK, 1); g.fillEllipse(fx, fy, 13 * m, 28 * m); g.fillTriangle(fx, fy + 10 * m, fx - 7 * m, fy + 22 * m, fx + 7 * m, fy + 22 * m); g.fillStyle(c, 1); g.fillEllipse(fx, fy, 10 * m, 24 * m); g.fillTriangle(fx, fy + 10 * m, fx - 5 * m, fy + 19 * m, fx + 5 * m, fy + 19 * m); g.fillStyle(lit(c, 0.4), 0.8); g.fillEllipse(fx + 1.5, fy, 4 * m, 17 * m); g.fillStyle(0xffffff, 1); g.fillCircle(fx - 1, fy - 7 * m, 2.1); g.fillStyle(INK, 1); g.fillCircle(fx - 1, fy - 7 * m, 1); });
  for (let i = 0; i < 5; i++) { g.fillStyle(0x4a4040, 1); g.fillEllipse(x - 16 + i * 8, y - 3, 11, 7); g.fillStyle(0xff8a3a, 0.9); g.fillEllipse(x - 16 + i * 8, y - 5, 5, 3); }
});

/** A lidded creel with a tail sticking out of it. */
export const creel = (x: number, y: number, fish: number, wicker = 0xb88a50): Piece => at(x, y, 60, 46, (g) => {
  shadow(g, x, y + 2, 42, 9, 0.3);
  poly(g, [{ x: x + 7, y: y - 24 }, { x: x + 21, y: y - 41 }, { x: x + 19, y: y - 31 }, { x: x + 29, y: y - 30 }], INK); poly(g, [{ x: x + 8, y: y - 23 }, { x: x + 20, y: y - 37 }, { x: x + 18, y: y - 29 }, { x: x + 26, y: y - 29 }], fish);
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 20, y - 25, 40, 27, 8); g.fillStyle(wicker, 1); g.fillRoundedRect(x - 18, y - 23, 36, 23, 7);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { g.fillStyle((r + i) % 2 ? dim(wicker, 0.28) : lit(wicker, 0.16), 1); g.fillRect(x - 15 + i * 4, y - 19 + r * 6, 3.4, 4.6); }
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 25, 41, 12); g.fillStyle(lit(wicker, 0.1), 1); g.fillEllipse(x, y - 26, 37, 9); drawCritterBall(g, x, y - 20, 3, 0xd8b04a, 1);
});

/** Rods leaned in a rack, lines and floats hanging. */
export const rodStand = (x: number, y: number, wood: number, floats: readonly number[]): Piece => at(x, y, 110, 100, (g) => {
  shadow(g, x, y + 2, 60, 10, 0.28);
  floats.forEach((c, i) => { const bx = x - 20 + i * 40 / Math.max(1, floats.length - 1), tx = bx + 15, ty = y - 86 + (i % 2) * 9; bar(g, { x: bx, y: y - 2 }, { x: tx, y: ty }, 2.6, i % 2 ? 0xa8743c : 0xc8964e); g.lineStyle(1.2, 0xf4ecd8, 0.8); g.lineBetween(tx, ty, tx + 5, ty + 30); drawCritterBall(g, tx + 5, ty + 32, 4, c, 1); drawCritterBall(g, bx + 3, y - 20, 4, 0x8a929c, 1); });
  for (const s of [-1, 1]) block(g, x + s * 29 - 3, y - 36, 6, 38, dim(wood, 0.2)); block(g, x - 34, y - 32, 68, 7, wood); block(g, x - 34, y - 9, 68, 7, dim(wood, 0.1));
});

// ── The dock ───────────────────────────────────────────────────────────

/** A gun on a naval carriage, run out toward `dir`, with its shot beside it. */
export const gun = (x: number, y: number, dir: 1 | -1, barrel: number, truck: number): Piece => at(x, y, 120, 70, (g) => {
  shadow(g, x, y + 3, 84, 13, 0.32); const q = (px: number, py: number): Pt => ({ x: x + px * dir, y: y + py });
  poly(g, [q(-30, -22), q(6, -28), q(16, -10), q(16, -4), q(-32, -4)], INK); poly(g, [q(-28, -20), q(5, -25), q(13, -10), q(13, -6), q(-29, -6)], truck); poly(g, [q(-28, -20), q(5, -25), q(6, -21), q(-28, -16)], lit(truck, 0.25), 0.8);
  poly(g, [q(-30, -44), q(44, -50), q(46, -32), q(-30, -24), q(-37, -34)], INK); poly(g, [q(-28, -41), q(42, -47), q(43, -35), q(-28, -27), q(-34, -34)], barrel); poly(g, [q(-27, -40), q(42, -46), q(42, -43), q(-27, -36)], lit(barrel, 0.4), 0.8);
  for (const k of [-14, 12]) { const a = q(k, -42.5 - (k + 14) * 0.06), b = q(k, -28.5 - (k + 14) * 0.1); g.lineStyle(4, dim(barrel, 0.35), 1); g.lineBetween(a.x, a.y, b.x, b.y); }
  const m = q(44, -41); g.fillStyle(INK, 1); g.fillEllipse(m.x, m.y, 9, 20); g.fillStyle(lit(barrel, 0.1), 1); g.fillEllipse(m.x, m.y, 6, 16); g.fillStyle(0x0a080a, 1); g.fillEllipse(m.x, m.y, 4, 10); const k = q(-38, -34); drawCritterBall(g, k.x, k.y, 5, barrel, 1);
  for (const px of [-20, 7]) { const w = q(px, -5); drawCritterBall(g, w.x, w.y, 7.5, dim(truck, 0.25), 1); g.fillStyle(GILT, 1); g.fillCircle(w.x, w.y, 2); }
  for (const [dx, dy] of [[-58, -5], [-46, -5], [-52, -14]]) { const b = q(dx, dy); drawCritterBall(g, b.x, b.y, 6.4, 0x3a3a44, 1); }
});

/** Crates in the House's livery, each with its number, `n` of them. */
export const crates = (x: number, y: number, n: number, wood: number, band: number): Piece => at(x, y, 110, 90, (g, rng) => {
  shadow(g, x, y + 3, 84, 13, 0.3);
  const spots: [number, number][] = [[-30, 0], [6, 0], [-12, -29], [34, -2]];
  spots.slice(0, n).forEach(([dx, dy], i) => { const bx = x + dx - 15, by = y + dy - 29, c = i % 2 ? wood : dim(wood, 0.1); block(g, bx, by, 31, 29, c, 2); g.lineStyle(1.3, dim(c, 0.4), 0.9); for (const k of [9.5, 19.5]) g.lineBetween(bx + 1, by + k, bx + 30, by + k); g.fillStyle(band, 1); g.fillRect(bx, by + 3, 31, 3.4); g.fillStyle(IVORY, 1); g.fillRect(bx + 7, by + 12, 17, 9); for (let d = 0; d < 4; d++) { g.fillStyle(INK, 1); g.fillRect(bx + 8.6 + d * 3.9, by + 14, 1.4 + Math.floor(rng() * 2), 5); } });
});

/** A mooring bollard cast as a king from a chess set, a hawser round its waist. */
export const bollard = (x: number, y: number, iron: number): Piece => at(x, y, 40, 50, (g) => {
  shadow(g, x, y + 2, 28, 8, 0.3);
  poly(g, [{ x: x - 12, y: y + 1 }, { x: x + 12, y: y + 1 }, { x: x + 6, y: y - 24 }, { x: x - 6, y: y - 24 }], INK); poly(g, [{ x: x - 10, y: y - 1 }, { x: x + 10, y: y - 1 }, { x: x + 4.6, y: y - 24 }, { x: x - 4.6, y: y - 24 }], iron); drawCritterBall(g, x, y - 28, 7.5, iron, 1); g.fillStyle(GILT, 1); g.fillRect(x - 1.5, y - 43, 3, 9); g.fillRect(x - 4.5, y - 40.5, 9, 3);
  for (let i = 0; i < 3; i++) { g.lineStyle(3.4, dim(0xc8b080, 0.3), 1); g.lineBetween(x - 10 + i, y - 8 - i * 3.6, x + 10 - i, y - 8 - i * 3.6); g.lineStyle(2, 0xd8c490, 1); g.lineBetween(x - 9 + i, y - 8.6 - i * 3.6, x + 9 - i, y - 8.6 - i * 3.6); }
});

/** A bell buoy hauled out for scraping, with the gull who lives on it. */
export const buoy = (x: number, y: number, body: number): Piece => at(x, y, 80, 96, (g) => {
  shadow(g, x, y + 3, 52, 12, 0.3);
  for (const q of [-1, 1]) bar(g, { x: x + q * 16, y: y - 24 }, { x: x + q * 6, y: y - 62 }, 3.4, 0x6a6a74); bar(g, { x: x - 9, y: y - 62 }, { x: x + 9, y: y - 62 }, 3.4, 0x6a6a74);
  g.fillStyle(INK, 1); g.slice(x, y - 42, 10, Math.PI, 0, false); g.fillPath(); g.fillRect(x - 12, y - 43, 24, 4); g.fillStyle(GILT, 1); g.slice(x, y - 42, 8, Math.PI, 0, false); g.fillPath(); drawCritterBall(g, x, y - 37, 3, 0x8a6a22, 1);
  drawCritterOrb(g, x, y - 18, 24, body, 1); g.fillStyle(IVORY, 1); g.fillRect(x - 23, y - 21, 46, 7); drawCritterGlint(g, x, y - 18, 24, 0.6);
  for (const q of [-1, 1]) drawCritterBall(g, x + q * 3.4, y - 65, 2.4, 0xe8a040, 1); drawCritterOrb(g, x, y - 74, 9, 0xf4f2ec, 1); g.fillStyle(0x8a94a4, 1); g.fillEllipse(x - 6, y - 74, 9, 7); poly(g, [{ x: x + 6, y: y - 78 }, { x: x + 16, y: y - 74 }, { x: x + 6, y: y - 71 }], 0xe8a040); drawCritterEyes(g, x, y - 75, 9, 0, 1);
});
