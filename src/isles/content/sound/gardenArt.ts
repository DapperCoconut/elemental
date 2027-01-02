import type { Pt, Rect } from '../../IslesTypes';
import { dim, type G, lit, mixC, shadow } from '../../art/IsleArt';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../../elements/kits/ElementVisuals';
import { at, bar, block, INK, type Piece, poly, quaver } from './workArt';

/** The two gardens of Choirholm: the cathedral's, where the beds are a choir, and the Libretto's, which is ruled like a page. */

/** Turned earth with a worn path between its rows, feathered into whatever it was dug out of. For the ground layer. */
export function plot(g: G, r: Rect, soil: number, path: number, sprig: number, rng: () => number): void {
  for (const [k, c] of [[14, dim(soil, 0.5)], [7, dim(soil, 0.28)], [0, soil]] as const) { g.fillStyle(c, k ? 0.55 : 1); g.fillRoundedRect(r.x - k, r.y - k * 0.7, r.w + k * 2, r.h + k * 1.4, 22); }
  for (let y = r.y + 14; y < r.y + r.h - 8; y += 12) { g.lineStyle(3, dim(soil, 0.24), 0.75); g.beginPath(); g.moveTo(r.x + 14, y); for (let x = r.x + 14; x < r.x + r.w - 12; x += 22) g.lineTo(x, y + Math.sin(x * 0.07 + y) * 2.2); g.strokePath(); }
  for (let i = 0; i < r.w * r.h / 380; i++) { g.fillStyle(rng() < 0.5 ? lit(soil, 0.16) : dim(soil, 0.32), 0.8); g.fillEllipse(r.x + 12 + rng() * (r.w - 24), r.y + 8 + rng() * (r.h - 16), 3 + rng() * 5, 2 + rng() * 2); }
  const mid = r.y + r.h / 2;
  for (let x = r.x + 18; x < r.x + r.w - 12; x += 26) { const px = x + rng() * 8, py = mid - 4 + rng() * 8; g.fillStyle(dim(path, 0.4), 0.8); g.fillEllipse(px, py + 2, 23, 11); g.fillStyle(path, 1); g.fillEllipse(px, py, 21, 9); g.fillStyle(lit(path, 0.22), 0.7); g.fillEllipse(px - 3, py - 1.5, 10, 3); }
  for (let i = 0; i < 40; i++) {
    const side = rng() < 0.5, x = side ? r.x + rng() * r.w : rng() < 0.5 ? r.x - 3 : r.x + r.w + 3, y = side ? (rng() < 0.5 ? r.y : r.y + r.h + 3) : r.y + rng() * r.h;
    for (const a of [-0.6, 0, 0.6]) { g.lineStyle(1.8, mixC(sprig, 0xffffff, rng() * 0.25), 0.9); g.lineBetween(x, y, x + Math.sin(a) * 8, y - 9 * Math.cos(a)); }
  }
}

/** A fence of old pens, points up, their nibs still inky. */
export const penFence = (x: number, y: number, w: number, woods: readonly number[], ink: number): Piece => at(x + w / 2, y, w + 16, 58, (g, rng) => {
  shadow(g, x + w / 2, y + 1, w, 8, 0.25);
  for (const d of [11, 22]) bar(g, x, y - d, x + w, y - d - 1, 3, 0x8a6a44);
  const n = Math.max(2, Math.round(w / 16));
  for (let i = 0; i <= n; i++) {
    const px = x + w * i / n, h = 30 + rng() * 6, t = (rng() - 0.5) * 3, c = woods[i % woods.length]; bar(g, px, y, px + t, y - h, 6, c); g.fillStyle(0xd0a850, 1); g.fillRect(px + t - 4, y - h - 2, 8, 5);
    poly(g, [{ x: px + t - 5.5, y: y - h - 1 }, { x: px + t + 5.5, y: y - h - 1 }, { x: px + t, y: y - h - 17 }], INK); poly(g, [{ x: px + t - 3.6, y: y - h - 2.5 }, { x: px + t + 3.6, y: y - h - 2.5 }, { x: px + t, y: y - h - 14 }], 0xc8ccd4); g.fillStyle(ink, 1); g.fillTriangle(px + t - 1.8, y - h - 9, px + t + 1.8, y - h - 9, px + t, y - h - 15); g.lineStyle(1, INK, 1); g.lineBetween(px + t, y - h - 3, px + t, y - h - 10);
  }
});

/** A rook with something to say, feet on y. */
function rook(g: G, x: number, y: number): void {
  poly(g, [{ x: x - 5, y: y - 9 }, { x: x - 17, y: y - 1 }, { x: x - 5, y: y - 3 }], 0x22242e); for (const q of [-1, 1]) drawCritterBall(g, x + q * 3.4, y - 1.5, 2.4, 0xe0a040, 1);
  drawCritterOrb(g, x, y - 11, 9, 0x3a3c4e, 1); poly(g, [{ x: x + 6, y: y - 14 }, { x: x + 16, y: y - 10 }, { x: x + 6, y: y - 8 }], 0xe0a040); drawCritterEyes(g, x, y - 11, 9, 0, 1); drawCritterGlint(g, x, y - 11, 9, 0.7);
}

/** The cathedral's scarecrow: a surplice on a stick, mouth open for a note that frightens nobody, conducting. */
export const chorister = (x: number, y: number, robe: number, gilt: number): Piece => at(x, y, 130, 118, (g) => {
  shadow(g, x, y + 2, 48, 11, 0.32); bar(g, x, y, x, y - 60, 5, 0x6e4c2c);
  const gown = [{ x: x - 12, y: y - 62 }, { x: x + 12, y: y - 62 }, { x: x + 21, y: y - 10 }, { x: x + 11, y: y - 15 }, { x, y: y - 8 }, { x: x - 11, y: y - 15 }, { x: x - 21, y: y - 10 }];
  for (const [s, hy] of [[-1, -58], [1, -74]] as const) { poly(g, [{ x: x + s * 8, y: y - 63 }, { x: x + s * 36, y: y + hy - 6 }, { x: x + s * 38, y: y + hy + 11 }, { x: x + s * 11, y: y - 43 }], INK); poly(g, [{ x: x + s * 9, y: y - 61 }, { x: x + s * 34, y: y + hy - 3 }, { x: x + s * 35, y: y + hy + 8 }, { x: x + s * 11, y: y - 46 }], 0xf4f0e6); drawCritterBall(g, x + s * 39, y + hy + 2, 5, 0xe8cc74, 1); }
  bar(g, x + 40, y - 73, x + 54, y - 92, 1.8, 0xf4f0e6);
  poly(g, gown.map((p) => ({ x: x + (p.x - x) * 1.1, y: y - 36 + (p.y - y + 36) * 1.07 })), INK); poly(g, gown, robe); poly(g, [{ x: x - 14, y: y - 62 }, { x: x + 14, y: y - 62 }, { x: x + 17, y: y - 34 }, { x: x + 8, y: y - 37 }, { x, y: y - 32 }, { x: x - 8, y: y - 37 }, { x: x - 17, y: y - 34 }], 0xf4f0e6); for (let i = 0; i < 4; i++) { g.lineStyle(1.3, 0xb8b4c0, 0.8); g.lineBetween(x - 9 + i * 6, y - 58, x - 11 + i * 7.4, y - 39); }
  drawCritterOrb(g, x, y - 77, 16, 0xe8d8d0, 1); g.fillStyle(0xb06a9a, 0.5); g.fillEllipse(x, y - 88, 24, 8);
  for (const s of [-1, 1]) { g.lineStyle(2.4, INK, 1); g.beginPath(); g.arc(x + s * 6, y - 79, 3.6, 3.4, 6, false); g.strokePath(); } g.fillStyle(INK, 1); g.fillEllipse(x, y - 69, 8, 10); g.fillStyle(0xa8384a, 1); g.fillEllipse(x, y - 67, 5, 5);
  g.lineStyle(3, gilt, 1); g.strokeEllipse(x, y - 99, 27, 8); g.lineStyle(1.6, 0x8a929c, 1); g.lineBetween(x - 9, y - 88, x - 11, y - 97); quaver(g, x + 26, y - 92, 15, gilt); quaver(g, x - 30, y - 88, 11, gilt, 0.8);
  rook(g, x - 27, y - 62);
});

/** The Libretto's: a man made of rejected pages, hat and all, reading himself. */
export const paperMan = (x: number, y: number, page: number, ink: number, ribbon: number): Piece => at(x, y, 120, 112, (g, rng) => {
  shadow(g, x, y + 2, 46, 10, 0.3); bar(g, x, y, x, y - 62, 5, 0x6e4c2c); bar(g, x - 32, y - 50, x + 32, y - 53, 4.4, 0x7c5832);
  const sheet = (px: number, py: number, w: number, h: number, a: number): void => { const c = Math.cos(a), s = Math.sin(a), q = (u: number, v: number): Pt => ({ x: px + u * c - v * s, y: py + u * s + v * c }); poly(g, [q(-w / 2 - 2, -h / 2 - 2), q(w / 2 + 2, -h / 2 - 2), q(w / 2 + 2, h / 2 + 2), q(-w / 2 - 2, h / 2 + 2)], INK); poly(g, [q(-w / 2, -h / 2), q(w / 2, -h / 2), q(w / 2, h / 2), q(-w / 2, h / 2)], mixC(page, 0xb8a888, rng() * 0.35)); for (let i = 1; i < h / 5; i++) { const l = q(-w / 2 + 3, -h / 2 + i * 5), r = q(w / 2 - 3 - rng() * w * 0.3, -h / 2 + i * 5); g.lineStyle(1.1, ink, 0.75); g.lineBetween(l.x, l.y, r.x, r.y); } };
  sheet(x - 13, y - 22, 19, 27, 0.16); sheet(x + 12, y - 21, 19, 27, -0.14); sheet(x - 26, y - 49, 23, 15, 0.1); sheet(x + 26, y - 50, 23, 15, -0.12); sheet(x, y - 41, 28, 32, 0.03);
  g.lineStyle(3, 0xc03040, 1); g.lineBetween(x - 10, y - 50, x + 11, y - 34); g.lineBetween(x + 11, y - 50, x - 10, y - 34);
  drawCritterOrb(g, x, y - 74, 15, page, 1); for (let i = 0; i < 3; i++) { g.lineStyle(1, ink, 0.45); g.lineBetween(x - 9, y - 66 + i * 3, x + 9, y - 66 + i * 3); } drawCritterEyes(g, x, y - 76, 14, 2.3, 1);
  poly(g, [{ x: x - 24, y: y - 84 }, { x: x + 24, y: y - 84 }, { x: x + 5, y: y - 92 }, { x, y: y - 109 }, { x: x - 5, y: y - 92 }], INK); poly(g, [{ x: x - 20, y: y - 86 }, { x: x + 20, y: y - 86 }, { x: x + 4, y: y - 93 }, { x, y: y - 104 }, { x: x - 4, y: y - 93 }], lit(page, 0.2)); g.fillStyle(ribbon, 1); g.fillRect(x - 18, y - 88, 36, 3);
  sheet(x + 40, y - 62, 15, 19, 0.2); rook(g, x - 30, y - 56);
});

/** Spade, rake and can on a rail with a hymn board above it: the numbers are how long each bed has to go. */
export const toolRail = (x: number, y: number, wood: number, sign: number): Piece => at(x, y, 116, 92, (g) => {
  shadow(g, x, y + 2, 82, 11, 0.3); const steel = 0xb8c2cc;
  for (const s of [-1, 1]) block(g, x + s * 36 - 3, y - 68, 6, 70, dim(wood, 0.2)); bar(g, x - 40, y - 42, x + 40, y - 42, 4, wood); block(g, x - 27, y - 80, 54, 25, sign, 2);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) { g.fillStyle(0xf4f0e2, 1); g.fillRect(x - 21 + i * 15, y - 77 + r * 10, 12, 8); g.lineStyle(1.4, INK, 1); const q = x - 15 + i * 15, v = y - 73 + r * 10; if ((i + r) % 3 === 0) g.strokeCircle(q, v, 2); else if ((i + r) % 3 === 1) g.lineBetween(q, v - 3, q, v + 3); else { g.lineBetween(q - 2, v - 2.5, q + 2, v - 2.5); g.lineBetween(q + 2, v - 2.5, q - 1, v + 3); } }
  bar(g, x - 25, y - 48, x - 23, y - 18, 3, 0xa87a4a); poly(g, [{ x: x - 30, y: y - 19 }, { x: x - 16, y: y - 19 }, { x: x - 17, y: y - 6 }, { x: x - 23, y }, { x: x - 29, y: y - 6 }], INK); poly(g, [{ x: x - 28, y: y - 17 }, { x: x - 18, y: y - 17 }, { x: x - 19, y: y - 7 }, { x: x - 23, y: y - 3 }, { x: x - 27, y: y - 7 }], steel);
  bar(g, x - 3, y - 49, x - 3, y - 9, 3, 0xa87a4a); bar(g, x - 12, y - 8, x + 6, y - 8, 3, steel); for (let i = 0; i < 5; i++) { g.lineStyle(2, steel, 1); g.lineBetween(x - 11 + i * 4, y - 6, x - 11 + i * 4, y - 1); }
  block(g, x + 15, y - 17, 18, 16, 0x8aa0b0, 3); bar(g, x + 33, y - 7, x + 42, y - 16, 2.6, 0x8aa0b0); g.lineStyle(2.6, INK, 1); g.strokeCircle(x + 24, y - 20, 7);
});

/** A wheelbarrow of compost with what fell off the heap still growing out of it. */
export const barrow = (x: number, y: number, body: number, load: number, top: readonly number[]): Piece => at(x, y, 106, 66, (g, rng) => {
  shadow(g, x, y + 2, 74, 11, 0.3); bar(g, x + 44, y - 21, x - 22, y - 9, 3.6, 0x7a5430); bar(g, x + 20, y - 14, x + 22, y, 3.6, 0x7a5430);
  for (let i = 0; i < 11; i++) { const a = i / 10; g.fillStyle(dim(load, 0.35), 1); g.fillCircle(x - 20 + a * 38, y - 27 - Math.sin(a * 3.14) * 11, 8); g.fillStyle(mixC(load, 0xffffff, rng() * 0.2), 1); g.fillCircle(x - 20 + a * 38, y - 28 - Math.sin(a * 3.14) * 11, 6); }
  top.forEach((c, i) => { const a = (i + 0.5) / top.length, px = x - 20 + a * 38, py = y - 37 - Math.sin(a * 3.14) * 9; g.lineStyle(2, 0x5a8a4a, 1); g.lineBetween(px, py + 6, px, py); drawCritterBall(g, px, py - 2, 4.2, c, 1); });
  poly(g, [{ x: x - 32, y: y - 29 }, { x: x + 28, y: y - 29 }, { x: x + 18, y: y - 8 }, { x: x - 20, y: y - 8 }], INK); poly(g, [{ x: x - 28, y: y - 27 }, { x: x + 25, y: y - 27 }, { x: x + 16, y: y - 10 }, { x: x - 18, y: y - 10 }], body); g.fillStyle(lit(body, 0.25), 0.8); g.fillRect(x - 27, y - 27, 51, 3); drawCritterBall(g, x - 27, y - 8, 9, 0x6a5440, 1); g.fillStyle(0xd0d4dc, 1); g.fillCircle(x - 27, y - 8, 2.6);
});

/** A rain butt made from a cracked bell, upside down, with its tap. */
export const bellButt = (x: number, y: number, bronze: number, water: number): Piece => at(x, y, 90, 66, (g) => {
  shadow(g, x, y + 2, 62, 12, 0.32); for (const s of [-1, 1]) block(g, x + s * 15 - 4, y - 10, 8, 12, 0x6a5038);
  const o = [{ x: x - 27, y: y - 46 }, { x: x + 27, y: y - 46 }, { x: x + 19, y: y - 31 }, { x: x + 15, y: y - 12 }, { x: x + 7, y: y - 4 }, { x: x - 7, y: y - 4 }, { x: x - 15, y: y - 12 }, { x: x - 19, y: y - 31 }];
  poly(g, o.map((p) => ({ x: x + (p.x - x) * 1.09, y: y - 25 + (p.y - y + 25) * 1.09 })), INK); poly(g, o, bronze); poly(g, [o[0], { x: x - 15, y: y - 46 }, { x: x - 8, y: y - 6 }, o[6], o[7]], lit(bronze, 0.25)); g.lineStyle(2, dim(bronze, 0.35), 1); g.lineBetween(x - 19, y - 32, x + 19, y - 32); g.lineBetween(x + 9, y - 44, x + 5, y - 36); g.lineBetween(x + 5, y - 36, x + 9, y - 27);
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 47, 59, 15); g.fillStyle(lit(bronze, 0.15), 1); g.fillEllipse(x, y - 47, 55, 12); g.fillStyle(water, 1); g.fillEllipse(x, y - 46, 47, 9); g.fillStyle(0xffffff, 0.55); g.fillEllipse(x - 9, y - 47, 14, 2.6);
  drawCritterBall(g, x + 16, y - 17, 3.4, 0xd0a850, 1); block(g, x + 27, y - 14, 15, 14, 0x8aa0b0, 3); g.lineStyle(2.4, INK, 1); g.strokeCircle(x + 34, y - 17, 6);
});

/** What the garden gives, bundled to go. */
export const trug = (x: number, y: number, blooms: readonly number[], wicker = 0xb88a50): Piece => at(x, y, 64, 50, (g) => {
  shadow(g, x, y + 2, 50, 9, 0.3);
  blooms.forEach((c, i) => { const bx = x - 15 + i * 30 / Math.max(1, blooms.length - 1); g.lineStyle(2, 0x5a8a4a, 1); g.lineBetween(bx, y - 10, bx, y - 22 - (i % 2) * 6); drawCritterBall(g, bx, y - 25 - (i % 2) * 6, 5.4, c, 1); });
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 23, y - 16, 46, 18, 7); g.fillStyle(wicker, 1); g.fillRoundedRect(x - 21, y - 14, 42, 14, 6); for (let i = 0; i < 9; i++) { g.lineStyle(1.4, dim(wicker, 0.35), 0.9); g.lineBetween(x - 18 + i * 4.5, y - 13 + (i % 2) * 2, x - 18 + i * 4.5, y - 3); }
});
