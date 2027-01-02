import type { AreaPainter, Pt, Rect } from '../../IslesTypes';
import { dim, type G, glow, lit, mixC, shadow } from '../../art/IsleArt';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../../elements/kits/ElementVisuals';
import { drawMat } from '../../../skills/MatArt';

/**
 * What Solmara's courts work with: the two terrace gardens, the yard of the Long Dig, the banks of the lake and the Font, and the
 * Workshop's basin. White marble, gold leaf and glass, and always somebody's home-made bit of shade. Everything stands on its (x, y).
 */

type Piece = NonNullable<AreaPainter['pieces']>[number];
const INK = 0x2a2420, MARBLE = 0xf1ede2, GOLD = 0xe4b032, WOOD = 0x9a6e42, STEEL = 0xb8c2cc, NIGHT = 0x2c2a44;
const at = (x: number, y: number, w: number, h: number, draw: Piece['draw']): Piece => ({ x, y, w, h, draw });
const TAU = Math.PI * 2;

const poly = (g: G, pts: Pt[], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts as Phaser.Geom.Point[], true); };
/** A filled shape with a dark edge of the same shape round it. */
function cut(g: G, pts: Pt[], c: number, e = 2.2): void {
  g.lineStyle(e * 2, INK, 1); g.strokePoints(pts as Phaser.Geom.Point[], true, true); poly(g, pts, c);
}
function block(g: G, x: number, y: number, w: number, h: number, c: number, r = 2): void {
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 1);
  g.fillStyle(c, 1); g.fillRoundedRect(x, y, w, h, r);
  g.fillStyle(lit(c, 0.4), 0.8); g.fillRect(x + 2, y + 1, Math.max(1, w - 4), Math.max(1.5, Math.min(3.5, h * 0.18)));
  g.fillStyle(dim(c, 0.3), 0.35); g.fillRect(x + 1, y + h - Math.min(5, h * 0.22), w - 2, Math.min(5, h * 0.22));
}
function bar(g: G, a: Pt, b: Pt, w: number, c: number): void {
  g.lineStyle(w + 3.4, INK, 1); g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(w, c, 1); g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(Math.max(1, w * 0.3), lit(c, 0.4), 0.8); g.lineBetween(a.x - w * 0.2, a.y - w * 0.2, b.x - w * 0.2, b.y - w * 0.2);
}
const oval = (g: G, x: number, y: number, w: number, h: number, c: number, a = 1): void => { g.fillStyle(c, a); g.fillEllipse(x, y, w, h); };
function star(g: G, x: number, y: number, r: number, c: number, a = 1, turn = 0): void {
  poly(g, Array.from({ length: 8 }, (_, i) => { const q = i % 2 ? r * 0.36 : r, b = turn + i * TAU / 8 - Math.PI / 2; return { x: x + Math.cos(b) * q, y: y + Math.sin(b) * q }; }), c, a);
}

// ── Terrace gardens ────────────────────────────────────────────────────

export interface PlotLook { soil: number; kerb: number; inlay: number; slab: number; sprig: number }
/** A plot let into the paving: a carved kerb with gold let into it, raked earth, and a walk of slabs between the rows. For the ground layer. */
export function plot(g: G, r: Rect, o: PlotLook, rng: () => number): void {
  g.fillStyle(0x000000, 0.14); g.fillRoundedRect(r.x - 15, r.y - 9, r.w + 36, r.h + 32, 18);
  for (const [k, c] of [[17, dim(o.kerb, 0.42)], [15, o.kerb], [5, dim(o.kerb, 0.34)]] as const) { g.fillStyle(c, 1); g.fillRoundedRect(r.x - k, r.y - k, r.w + k * 2, r.h + k * 2, 14 - (15 - k) * 0.5); }
  g.lineStyle(2, o.inlay, 0.95); g.strokeRoundedRect(r.x - 10, r.y - 10, r.w + 20, r.h + 20, 11);
  for (let x = r.x + 30; x < r.x + r.w - 10; x += 62) for (const y of [r.y - 15, r.y + r.h + 5]) { g.lineStyle(1.5, dim(o.kerb, 0.3), 0.8); g.lineBetween(x, y, x, y + 10); }
  for (const [x, y] of [[r.x - 8, r.y - 8], [r.x + r.w + 8, r.y - 8], [r.x - 8, r.y + r.h + 8], [r.x + r.w + 8, r.y + r.h + 8]]) { oval(g, x, y, 15, 15, dim(o.inlay, 0.45)); oval(g, x, y, 12, 12, o.inlay); star(g, x, y, 5, lit(o.inlay, 0.6)); }
  g.fillStyle(o.soil, 1); g.fillRoundedRect(r.x, r.y, r.w, r.h, 7); g.fillStyle(0x000000, 0.22); g.fillRect(r.x + 3, r.y, r.w - 6, 7);
  for (let y = r.y + 15; y < r.y + r.h - 6; y += 11) {
    g.lineStyle(3, dim(o.soil, 0.25), 0.8); g.beginPath(); g.moveTo(r.x + 8, y); for (let x = r.x + 8; x < r.x + r.w - 6; x += 20) g.lineTo(x, y + Math.sin(x * 0.06 + y) * 2); g.strokePath();
    g.lineStyle(1.2, lit(o.soil, 0.16), 0.6); g.beginPath(); g.moveTo(r.x + 8, y + 3); for (let x = r.x + 8; x < r.x + r.w - 6; x += 20) g.lineTo(x, y + 3 + Math.sin(x * 0.06 + y) * 2); g.strokePath();
  }
  for (let i = 0; i < r.w * r.h / 420; i++) oval(g, r.x + 9 + rng() * (r.w - 18), r.y + 8 + rng() * (r.h - 14), 3 + rng() * 5, 2 + rng() * 2, rng() < 0.5 ? lit(o.soil, 0.2) : dim(o.soil, 0.35), 0.8);
  const mid = r.y + r.h / 2;
  for (let x = r.x + 8; x < r.x + r.w - 30; x += 38) { const w = 32, y = mid - 8 + rng() * 2; g.fillStyle(dim(o.slab, 0.45), 1); g.fillRoundedRect(x, y + 3, w, 15, 4); g.fillStyle(o.slab, 1); g.fillRoundedRect(x, y, w, 15, 4); g.fillStyle(lit(o.slab, 0.5), 0.8); g.fillRect(x + 3, y + 1.5, w - 6, 2.4); g.lineStyle(1, dim(o.slab, 0.2), 0.7); g.lineBetween(x + 6 + rng() * 8, y + 4, x + 16 + rng() * 8, y + 12); }
  for (let i = 0; i < 22; i++) { const side = rng() < 0.5, x = side ? r.x + rng() * r.w : rng() < 0.5 ? r.x + 3 : r.x + r.w - 3, y = side ? r.y + r.h - 2 : r.y + 12 + rng() * (r.h - 16); for (const a of [-0.6, 0, 0.6]) { g.lineStyle(1.8, mixC(o.sprig, 0xffffff, rng() * 0.25), 0.95); g.lineBetween(x, y, x + Math.sin(a) * 7, y - 8 * Math.cos(a)); } }
}

/** A knee-high rail of turned marble, for the back of a plot. */
export const lowRail = (x: number, y: number, w: number, stone = MARBLE, cap = GOLD): Piece => at(x + w / 2, y, w + 24, 44, (g) => {
  shadow(g, x + w / 2, y + 2, w, 8, 0.22);
  block(g, x, y - 7, w, 6, stone); const n = Math.max(3, Math.round(w / 17));
  for (let i = 0; i <= n; i++) { const px = x + 4 + (w - 8) * i / n; oval(g, px, y - 14, 10, 15, INK); oval(g, px, y - 14, 7, 12.5, stone); oval(g, px - 1, y - 16, 2.6, 6, 0xffffff, 0.9); }
  block(g, x - 3, y - 29, w + 6, 7, stone);
  for (const p of [x, x + w]) { block(g, p - 6, y - 33, 12, 33, dim(stone, 0.05)); drawCritterBall(g, p, y - 38, 5.5, cap, 1); }
});

/** A spade, a rake and a little hoe on a gilt stand, with a straw hat hung on the end. */
export const toolStand = (x: number, y: number, hat = 0xe8d48a): Piece => at(x, y, 110, 74, (g) => {
  shadow(g, x, y + 2, 80, 10, 0.26);
  for (const s of [-1, 1]) { block(g, x + s * 34 - 3.5, y - 48, 7, 48, MARBLE); drawCritterBall(g, x + s * 34, y - 52, 4.6, GOLD, 1); }
  bar(g, { x: x - 34, y: y - 42 }, { x: x + 34, y: y - 42 }, 4, GOLD);
  bar(g, { x: x - 21, y: y - 50 }, { x: x - 20, y: y - 18 }, 3, WOOD); cut(g, [{ x: x - 27, y: y - 19 }, { x: x - 13, y: y - 19 }, { x: x - 14, y: y - 7 }, { x: x - 20, y: y - 1 }, { x: x - 26, y: y - 7 }], STEEL, 1.5);
  bar(g, { x: x - 2, y: y - 51 }, { x: x - 2, y: y - 10 }, 3, WOOD); bar(g, { x: x - 10, y: y - 9 }, { x: x + 6, y: y - 9 }, 3, STEEL); for (let i = 0; i < 5; i++) { g.lineStyle(2, dim(STEEL, 0.1), 1); g.lineBetween(x - 10 + i * 4, y - 7, x - 10 + i * 4, y - 1); }
  bar(g, { x: x + 14, y: y - 50 }, { x: x + 13, y: y - 9 }, 3, WOOD); bar(g, { x: x + 13, y: y - 9 }, { x: x + 21, y: y - 5 }, 4, STEEL);
  oval(g, x + 34, y - 34, 31, 29, INK); oval(g, x + 34, y - 34, 27, 25, hat); g.lineStyle(1.3, dim(hat, 0.28), 0.9); g.strokeEllipse(x + 34, y - 34, 21, 19); oval(g, x + 34, y - 35, 15, 14, dim(hat, 0.1)); g.lineStyle(3, 0xc4573e, 1); g.strokeEllipse(x + 34, y - 35, 15, 14);
});

/** A seed table of glass bells, each with a green thing under it that has not decided yet. */
export const clocheTable = (x: number, y: number, buds: readonly number[]): Piece => at(x, y, 116, 70, (g) => {
  const w = 34 + buds.length * 20, l = x - w / 2; shadow(g, x, y + 2, w, 11, 0.28);
  for (const s of [l + 5, l + w - 13]) block(g, s, y - 22, 8, 22, dim(WOOD, 0.15)); block(g, l, y - 29, w, 9, WOOD);
  buds.forEach((c, i) => { const px = l + 27 + i * 20; oval(g, px, y - 30, 17, 6, 0x4a3020); g.lineStyle(2, 0x6a9a3a, 1); g.lineBetween(px, y - 30, px + (i % 2 ? 2 : -2), y - 41); oval(g, px - 4, y - 37, 7, 4, 0x8aba4a); oval(g, px + 4, y - 35, 7, 4, 0x7aaa3a); drawCritterBall(g, px + (i % 2 ? 2 : -2), y - 44, 3.6, c, 1); g.fillStyle(0xdcf2fb, 0.34); g.fillRoundedRect(px - 9, y - 55, 18, 26, 9); g.lineStyle(1.6, 0x8fb8cc, 0.95); g.strokeRoundedRect(px - 9, y - 55, 18, 26, { tl: 9, tr: 9, bl: 2, br: 2 }); g.lineStyle(2, 0xffffff, 0.9); g.lineBetween(px - 5, y - 48, px - 5, y - 37); drawCritterBall(g, px, y - 57, 2.6, GOLD, 1); });
});

/** A tall water jar with a brass tap, and a can under it with a duckling's beak for a spout. */
export const waterJar = (x: number, y: number, glaze = MARBLE, band = GOLD): Piece => at(x, y, 90, 80, (g) => {
  shadow(g, x + 6, y + 2, 66, 12, 0.3);
  cut(g, [{ x: x - 13, y: y - 62 }, { x: x + 13, y: y - 62 }, { x: x + 21, y: y - 42 }, { x: x + 20, y: y - 20 }, { x: x + 11, y }, { x: x - 11, y }, { x: x - 20, y: y - 20 }, { x: x - 21, y: y - 42 }], glaze);
  g.fillStyle(band, 1); g.fillRect(x - 21, y - 42, 42, 4); g.fillRect(x - 19, y - 18, 38, 3); for (let i = 0; i < 5; i++) star(g, x - 15 + i * 7.5, y - 30, 4, band, 0.9); oval(g, x - 11, y - 34, 5, 32, 0xffffff, 0.6);
  oval(g, x, y - 62, 31, 11, INK); oval(g, x, y - 62, 27, 8, 0x7ac0d8); oval(g, x - 4, y - 63, 10, 2.4, 0xffffff, 0.7); bar(g, { x: x + 18, y: y - 15 }, { x: x + 27, y: y - 15 }, 4, GOLD);
  const c = 0xf2c84a; bar(g, { x: x + 43, y: y - 12 }, { x: x + 51, y: y - 19 }, 3, 0xe08a30); drawCritterOrb(g, x + 34, y - 10, 10, c, 1); drawCritterEyes(g, x + 36, y - 12, 8, 0.2, 1); g.lineStyle(2.6, INK, 1); g.beginPath(); g.arc(x + 31, y - 20, 6, Math.PI, TAU); g.strokePath();
});

/** A barrow heaped with something, shafts toward you. */
export const barrow = (x: number, y: number, body: number, load: number, top: readonly number[] = []): Piece => at(x, y, 104, 62, (g, rng) => {
  shadow(g, x, y + 2, 74, 11, 0.3);
  bar(g, { x: x + 44, y: y - 22 }, { x: x - 22, y: y - 9 }, 3.6, WOOD); bar(g, { x: x + 20, y: y - 14 }, { x: x + 22, y }, 3.6, WOOD);
  for (let i = 0; i < 11; i++) { const a = i / 10, h = Math.sin(a * Math.PI) * 11; oval(g, x - 20 + a * 38, y - 27 - h, 17, 16, dim(load, 0.35)); oval(g, x - 20 + a * 38, y - 28 - h, 12, 11, mixC(load, 0xffffff, rng() * 0.25)); }
  top.forEach((c, i) => { const a = (i + 0.5) / top.length; drawCritterBall(g, x - 18 + a * 34, y - 36 - Math.sin(a * Math.PI) * 9, 4, c, 1); });
  cut(g, [{ x: x - 28, y: y - 27 }, { x: x + 25, y: y - 27 }, { x: x + 16, y: y - 10 }, { x: x - 18, y: y - 10 }], body); g.fillStyle(lit(body, 0.4), 0.9); g.fillRect(x - 27, y - 27, 51, 3); star(g, x - 1, y - 18, 6, GOLD);
  drawCritterBall(g, x - 27, y - 8, 9, GOLD, 1); for (let i = 0; i < 3; i++) { g.lineStyle(1.6, INK, 0.7); const a = i * 1.05; g.lineBetween(x - 27 - Math.cos(a) * 7, y - 8 - Math.sin(a) * 7, x - 27 + Math.cos(a) * 7, y - 8 + Math.sin(a) * 7); } oval(g, x - 27, y - 8, 5, 5, MARBLE);
});

/** Noon's scarecrow: smoked glasses, and a parasol nobody has dared to confiscate. The sparrows come for the shade. */
export const parasolScare = (x: number, y: number): Piece => at(x, y, 130, 140, (g) => {
  oval(g, x + 6, y + 3, 104, 24, 0x4a4060, 0.34); bar(g, { x, y }, { x, y: y - 66 }, 5, WOOD); bar(g, { x: x - 32, y: y - 50 }, { x: x + 32, y: y - 56 }, 4.5, WOOD);
  cut(g, [{ x: x - 30, y: y - 58 }, { x: x + 30, y: y - 64 }, { x: x + 32, y: y - 48 }, { x: x + 13, y: y - 44 }, { x: x + 18, y: y - 14 }, { x: x + 6, y: y - 19 }, { x, y: y - 11 }, { x: x - 7, y: y - 19 }, { x: x - 17, y: y - 13 }, { x: x - 13, y: y - 43 }, { x: x - 32, y: y - 42 }], 0xefe2c4);
  for (let i = 0; i < 4; i++) { g.fillStyle(0xc4573e, 0.8); g.fillRect(x - 11 + i * 7, y - 54, 3, 34); } for (let i = 0; i < 3; i++) drawCritterBall(g, x + 1, y - 46 + i * 9, 2.4, GOLD, 1);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const hy = y - 52 - s * 4; g.lineStyle(2, i % 2 ? 0xd8c070 : 0xb89a4a, 1); g.lineBetween(x + s * 30, hy, x + s * 39, hy - 7 + i * 3.4); }
  // The parasol, in the other hand, tilted over the lot.
  bar(g, { x: x + 31, y: y - 40 }, { x: x + 9, y: y - 116 }, 3, 0x6a4a30);
  const top: Pt = { x: x + 6, y: y - 128 }, rim = Array.from({ length: 9 }, (_, i) => ({ x: x - 50 + i * 13.4, y: y - 88 - Math.sin(i / 8 * Math.PI) * 12 - i * 1.6 })); cut(g, [top, ...rim.slice().reverse()], NIGHT);
  for (let i = 0; i < 8; i += 2) poly(g, [top, rim[i], rim[i + 1]], 0x4a4670); for (let i = 0; i < 8; i++) { const mx = (rim[i].x + rim[i + 1].x) / 2, my = (rim[i].y + rim[i + 1].y) / 2; drawCritterBall(g, mx, my + 2, 3, i % 2 ? GOLD : 0x8a86c0, 1); } for (const [u, v] of [[-18, -104], [6, -112], [24, -104], [-2, -100]]) star(g, x + u, y + v, 4, 0xfff0b0, 0.95); drawCritterBall(g, top.x, top.y - 3, 4, GOLD, 1);
  drawCritterOrb(g, x - 3, y - 76, 14, 0xe8cfae, 1); for (const s of [-1, 1]) { oval(g, x - 3 + s * 6, y - 77, 12, 10, INK); oval(g, x - 3 + s * 6, y - 77, 9, 7.4, 0x3c3850); oval(g, x - 5 + s * 6, y - 79, 3, 2, 0xffffff, 0.8); } g.lineStyle(2, INK, 1); g.lineBetween(x - 5, y - 78, x - 1, y - 78); g.beginPath(); g.arc(x - 3, y - 71, 5, 0.3, 2.84); g.strokePath();
  for (const [u, s] of [[-26, 1], [22, -1]] as const) sparrow(g, x + u, y + 2, s);
});
function sparrow(g: G, x: number, y: number, face: 1 | -1, c = 0xa8805a): void {
  for (const q of [-1, 1]) drawCritterBall(g, x + q * 3, y - 1.4, 2, 0xe0a040, 1); cut(g, [{ x: x - face * 5, y: y - 9 }, { x: x - face * 15, y: y - 13 }, { x: x - face * 6, y: y - 5 }], dim(c, 0.3), 1);
  drawCritterOrb(g, x, y - 9, 7.6, c, 1); oval(g, x + face * 1.5, y - 6, 8, 6, 0xf0e0c8); poly(g, [{ x: x + face * 6, y: y - 11 }, { x: x + face * 12, y: y - 8.6 }, { x: x + face * 6, y: y - 7 }], 0xe0a040); drawCritterEyes(g, x + face, y - 10, 6.4, face > 0 ? 0 : Math.PI, 1); drawCritterGlint(g, x, y - 9, 7.6, 0.6);
}

/** Mural's scarecrow: a painter's smock stuffed with rags, still holding up a thumb to measure. Somebody has given it a shadow, in charcoal. */
export const painterScare = (x: number, y: number): Piece => at(x, y, 120, 116, (g, rng) => {
  poly(g, [{ x: x - 4, y }, { x: x + 4, y }, { x: x + 44, y: y + 15 }, { x: x + 62, y: y + 10 }, { x: x + 56, y: y + 20 }, { x: x + 34, y: y + 20 }], 0x1e1c22, 0.75); for (let i = 0; i < 9; i++) { g.lineStyle(1.6, 0x1e1c22, 0.7); g.lineBetween(x + 6 + i * 6, y + 2 + i * 1.8, x + 12 + i * 5.6, y + 8 + i * 1.6); }
  bar(g, { x, y }, { x, y: y - 66 }, 5, WOOD); bar(g, { x: x - 34, y: y - 48 }, { x: x + 30, y: y - 60 }, 4.5, WOOD);
  cut(g, [{ x: x - 30, y: y - 56 }, { x: x + 28, y: y - 67 }, { x: x + 30, y: y - 51 }, { x: x + 14, y: y - 45 }, { x: x + 20, y: y - 12 }, { x: x - 19, y: y - 12 }, { x: x - 13, y: y - 43 }, { x: x - 31, y: y - 41 }], 0xf4f0e8);
  for (let i = 0; i < 15; i++) { const c = [0xff5ac0, 0x2c52d4, 0xf6c628, 0x28a07a, 0xe0402a][i % 5]; oval(g, x - 14 + rng() * 28, y - 44 + rng() * 29, 4 + rng() * 5, 3 + rng() * 4, c, 0.9); }
  drawCritterBall(g, x + 32, y - 60, 6, 0xe8c8a8, 1); bar(g, { x: x + 33, y: y - 62 }, { x: x + 34, y: y - 72 }, 3.4, 0xe8c8a8);
  oval(g, x - 38, y - 42, 31, 23, INK); oval(g, x - 38, y - 43, 27, 19, 0xb98a5a); [0xff5ac0, 0x2c52d4, 0xf6c628, 0x28a07a, 0xe0402a].forEach((c, i) => drawCritterBall(g, x - 47 + (i % 3) * 8.6, y - 47 + Math.floor(i / 3) * 7, 3, c, 1)); oval(g, x - 29, y - 39, 6, 5, INK);
  drawCritterOrb(g, x, y - 77, 15, 0xe8c8a8, 1); drawCritterEyes(g, x + 1, y - 78, 13, -0.35, 1); drawCritterBall(g, x + 2, y - 73, 3.6, 0xe0402a, 1); g.lineStyle(2.4, 0x5a3a28, 1); for (const s of [-1, 1]) { g.beginPath(); g.arc(x + 2 + s * 6, y - 71, 5, s > 0 ? 0.6 : 1.1, s > 0 ? 2.1 : 2.6); g.strokePath(); }
  oval(g, x - 2, y - 91, 37, 15, INK); oval(g, x - 2, y - 92, 33, 12, 0x8a4ec8); oval(g, x - 8, y - 95, 16, 4, 0xffffff, 0.35); bar(g, { x: x - 1, y: y - 97 }, { x: x + 1, y: y - 102 }, 2.4, 0x8a4ec8); drawCritterGlint(g, x, y - 77, 15, 0.5); sparrow(g, x - 34, y - 53, 1, 0x6a8ad0);
});

/** Jars of brushes soaking, and the saucers the petals are ground in. */
export const brushTable = (x: number, y: number, tints: readonly number[]): Piece => at(x, y, 124, 72, (g) => {
  const w = 24 + tints.length * 19, l = x - w / 2; shadow(g, x, y + 2, w, 11, 0.28); for (const s of [l + 4, l + w - 12]) block(g, s, y - 23, 8, 23, dim(WOOD, 0.1)); block(g, l, y - 30, w, 9, 0xc8a878);
  tints.forEach((c, i) => { const px = l + 22 + i * 19; if (i % 2) { oval(g, px, y - 31, 18, 7, INK); oval(g, px, y - 32, 15, 5, MARBLE); oval(g, px, y - 33, 11, 3.4, c); drawCritterBall(g, px + 2, y - 36, 3, lit(c, 0.25), 1); return; }
    for (const [a, h] of [[-5, 24], [0, 29], [5, 22]]) { bar(g, { x: px + a * 0.5, y: y - 40 }, { x: px + a, y: y - 38 - h * 0.62 }, 1.8, 0xd8b078); oval(g, px + a * 1.1, y - 40 - h * 0.72, 5, 10, INK); oval(g, px + a * 1.1, y - 40 - h * 0.72, 3.4, 8, a ? lit(c, 0.25) : c); } g.fillStyle(0xdcf2fb, 0.55); g.fillRoundedRect(px - 8, y - 45, 16, 15, 3); g.fillStyle(c, 0.75); g.fillRoundedRect(px - 6.6, y - 39, 13.2, 8, 2); g.lineStyle(1.6, 0x8fb8cc, 1); g.strokeRoundedRect(px - 8, y - 45, 16, 15, 3); });
  for (let i = 0; i < 4; i++) { const c = tints[i % tints.length]; g.fillStyle(c, 0.9); g.fillRoundedRect(l + 20 + i * 23, y - 22, 3, 5 + (i * 7) % 9, 1.5); }
});

// ── The yard of the Long Dig ───────────────────────────────────────────

/** The hill behind the mine: benches of quarried marble, drill marks, rusty seams and a few wild tufts. */
export const quarryFace = (x: number, y: number, w: number, h: number, stone: number, seam: number): Piece => at(x, y, w + 30, h + 20, (g, rng) => {
  shadow(g, x, y + 4, w * 1.05, 24, 0.3); const rows = 4;
  for (let r = 0; r < rows; r++) {
    const ww = w * (0.72 + 0.28 * (r + 1) / rows), y1 = y - h + h * (r + 1) / rows, hh = h / rows + 5; let px = x - ww / 2;
    while (px < x + ww / 2 - 6) { const bw = Math.min(30 + rng() * 34, x + ww / 2 - px), c = mixC(stone, rng() < 0.5 ? 0x8a8272 : 0xffffff, rng() * 0.3), up = rng() * 6; block(g, px + 1, y1 - hh - up, bw - 2, hh + up, c, 4);
      for (let i = 0; i < bw / 15 - 0.6; i++) { g.lineStyle(2.2, dim(c, 0.3), 0.55); g.lineBetween(px + 9 + i * 14, y1 - hh + 5, px + 9 + i * 14, y1 - hh * 0.42); } if (rng() < 0.4) { g.lineStyle(2.4, seam, 0.85); g.lineBetween(px + 4, y1 - hh * 0.3, px + bw * 0.5, y1 - hh * 0.5); g.lineBetween(px + bw * 0.5, y1 - hh * 0.5, px + bw - 5, y1 - hh * 0.25); } px += bw; }
  }
  for (let i = 0; i < 7; i++) { const tx = x - w * 0.34 + rng() * w * 0.68, ty = y - h - 2 + (i % 3) * h / rows * 0.9; for (const a of [-0.7, 0, 0.7]) { g.lineStyle(2, 0xa8a050, 1); g.lineBetween(tx, ty, tx + Math.sin(a) * 9, ty - 9 * Math.cos(a)); } }
});
/** A narrow railway on the ground. */
export function track(g: G, pts: readonly Pt[], sleeper = WOOD): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
    for (let d = 6; d < l; d += 15) { const x = a.x + ux * d, y = a.y + uy * d; g.lineStyle(6.4, dim(sleeper, 0.5), 1); g.lineBetween(x - uy * 15, y + ux * 15 + 1, x + uy * 15, y - ux * 15 + 1); g.lineStyle(4, sleeper, 1); g.lineBetween(x - uy * 14, y + ux * 14, x + uy * 14, y - ux * 14); }
    for (const s of [-9, 9]) { g.lineStyle(4.4, 0x5a4410, 1); g.lineBetween(a.x - uy * s, a.y + ux * s + 1, b.x - uy * s, b.y + ux * s + 1); g.lineStyle(2, 0xf0c85a, 1); g.lineBetween(a.x - uy * s, a.y + ux * s, b.x - uy * s, b.y + ux * s); }
  }
}
/** What came out and was not wanted, with the odd thing showing that should have been. */
export const spoil = (x: number, y: number, w: number, rock: number, ores: readonly string[]): Piece => at(x, y, w + 30, w * 0.5 + 24, (g, rng) => {
  shadow(g, x, y + 3, w * 1.1, 17, 0.28); const h = w * 0.42;
  for (let row = 5; row >= 0; row--) { const ww = w * (1 - row * 0.155), n = Math.max(2, Math.round(ww / 16)); for (let i = 0; i < n; i++) { const px = x - ww / 2 + ww * (i + 0.5) / n + (rng() - 0.5) * 6, py = y - row * h / 6 - 4, r = 8 + rng() * 6, c = mixC(rock, rng() < 0.5 ? 0x8a8070 : 0xffffff, rng() * 0.4), k = 5 + Math.floor(rng() * 3), pts = Array.from({ length: k }, (_, j) => ({ x: px + Math.cos(j * TAU / k + i) * r, y: py + Math.sin(j * TAU / k + i) * r * 0.78 })); cut(g, pts, c, 1.4); oval(g, px - r * 0.25, py - r * 0.3, r * 0.8, r * 0.32, 0xffffff, 0.7); } }
  ores.forEach((m, i) => drawMat(g, m, x - w * 0.27 + i * w * 0.54 / Math.max(1, ores.length - 1), y - h * (0.26 + (i % 2) * 0.32), 9));
});
/** Pit props, stacked with their ends showing and painted a ring for every ten floors they are good for. */
export const propStack = (x: number, y: number, wood = 0xb08450): Piece => at(x, y, 120, 64, (g) => {
  shadow(g, x, y + 3, 100, 14, 0.3);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) { const px = x - 36 + i * 18 + r * 9, py = y - 8 - r * 15; oval(g, px, py, 21, 21, INK); oval(g, px, py, 17.6, 17.6, [0xd83a3a, GOLD, 0x3a8a5a][r]); oval(g, px, py, 13, 13, lit(wood, 0.3)); g.lineStyle(1.2, dim(wood, 0.1), 1); g.strokeCircle(px, py, 4); g.strokeCircle(px, py, 1.7); }
  for (const s of [-1, 1]) block(g, x + s * 50 - 2.5, y - 34, 5, 36, MARBLE);
});
/** A tub on the rails. `rider`: a mole who considers it a seat. */
export const oreTub = (x: number, y: number, body: number, ore: string, rider?: number): Piece => at(x, y, 84, 84, (g) => {
  shadow(g, x, y + 4, 64, 12, 0.3);
  if (rider !== undefined) mole(g, x + 1, y - 35, rider); else for (let i = 0; i < 6; i++) drawMat(g, ore, x - 19 + i * 7.6, y - 32 - (i % 3) * 5, 9);
  cut(g, [{ x: x - 28, y: y - 31 }, { x: x + 28, y: y - 31 }, { x: x + 22, y: y - 8 }, { x: x - 22, y: y - 8 }], body); g.fillStyle(GOLD, 1); g.fillRect(x - 27, y - 31, 54, 3.4); for (const s of [-1, 1]) for (const v of [-24, -13]) oval(g, x + s * 20, y + v, 3, 3, dim(body, 0.4)); drawMat(g, ore, x, y - 18, 8);
  for (const s of [-1, 1]) { drawCritterBall(g, x + s * 14, y - 3, 6.6, 0x6a6470, 1); oval(g, x + s * 14, y - 3, 4, 4, GOLD); }
});
/** In smoked goggles: he came up by mistake, and it is very bright. */
function mole(g: G, x: number, y: number, c: number): void {
  drawCritterOrb(g, x, y - 9, 16, c, 1); for (const s of [-1, 1]) { oval(g, x + s * 7, y - 12, 14, 12, INK); oval(g, x + s * 7, y - 12, 10.6, 8.8, 0x3c3850); oval(g, x + s * 7 - 2, y - 14, 3.4, 2.2, 0xffffff, 0.85); } drawCritterBall(g, x, y - 4, 4, 0xf09aa0, 1); g.lineStyle(1.8, INK, 1); g.beginPath(); g.arc(x, y - 2, 4.4, 0.4, 2.7); g.strokePath(); drawCritterGlint(g, x, y - 9, 16, 0.6);
  oval(g, x, y - 23, 30, 9, INK); oval(g, x, y - 24, 27, 7, 0xe8d48a); oval(g, x, y - 27, 18, 10, 0xe8d48a); g.fillStyle(0xc4573e, 1); g.fillRect(x - 9, y - 26, 18, 2.6); for (const s of [-1, 1]) drawCritterBall(g, x + s * 17, y + 2, 5.4, 0xf0b0a8, 1);
}
/** How deep they have got: thirty pegs, and the ones somebody has reached pulled out and hung up. */
export const depthBoard = (x: number, y: number): Piece => at(x, y, 90, 104, (g) => {
  shadow(g, x, y + 2, 66, 9, 0.28); for (const s of [-1, 1]) block(g, x + s * 27 - 3, y - 84, 6, 84, WOOD); block(g, x - 33, y - 94, 66, 68, 0x3a3634, 3); g.lineStyle(2, GOLD, 1); g.strokeRect(x - 30, y - 91, 60, 62); star(g, x, y - 99, 8, GOLD);
  for (let i = 0; i < 30; i++) { const px = x - 23 + (i % 5) * 11.5, py = y - 83 + Math.floor(i / 5) * 9.6, c = [0xd8a83a, 0xe0d2b8, 0x9ab0d0, 0xc89a3a, 0xffe07a][Math.floor(i / 6)]; if (i < 19) drawCritterBall(g, px, py, 3.3, c, 1); else { g.lineStyle(1.4, 0x8a8478, 0.9); g.strokeCircle(px, py, 2.4); } if (i % 3 === 2 && i < 19) { g.lineStyle(1.4, 0xffffff, 0.85); g.strokeCircle(px, py, 4.6); } }
});
/** A lamp for going where the sun does not: a star in a cage, on a crook. */
export const starLamp = (x: number, y: number): Piece => at(x, y, 60, 104, (g) => {
  shadow(g, x, y + 1, 26, 8, 0.28); bar(g, { x, y }, { x, y: y - 88 }, 4.5, 0x4a4650); bar(g, { x, y: y - 88 }, { x: x + 19, y: y - 90 }, 4, 0x4a4650); g.lineStyle(2, GOLD, 1); g.lineBetween(x + 18, y - 88, x + 18, y - 79);
  glow(g, x + 18, y - 66, 20, 0x9ad0ff, 0.1, 3); g.fillStyle(NIGHT, 1); g.fillRoundedRect(x + 7, y - 79, 22, 27, 6); star(g, x + 18, y - 66, 9.5, 0xfff4c0); drawCritterEyes(g, x + 18, y - 66, 6.4, 1.2, 1); g.lineStyle(2, GOLD, 1); g.strokeRoundedRect(x + 7, y - 79, 22, 27, 6); block(g, x + 6, y - 82, 24, 4, GOLD); block(g, x + 6, y - 53, 24, 4, GOLD); block(g, x - 8, y - 6, 16, 6, MARBLE);
});

// ── The lake and the Font ──────────────────────────────────────────────

/** Rods leaned in a gilt rack, each with its own bait light hanging. */
export const rodRack = (x: number, y: number, lights: readonly number[]): Piece => at(x, y, 120, 104, (g) => {
  shadow(g, x, y + 2, 72, 10, 0.28);
  lights.forEach((c, i) => { const bx = x - 24 + i * 48 / Math.max(1, lights.length - 1), tx = bx + 15, ty = y - 90 + (i % 2) * 10; bar(g, { x: bx, y: y - 2 }, { x: tx, y: ty }, 2.6, i % 2 ? 0xa8743c : 0xf0ead8); g.lineStyle(1.2, 0xffffff, 0.9); g.lineBetween(tx, ty, tx + 6, ty + 28); glow(g, tx + 6, ty + 32, 9, c, 0.12, 2); drawCritterBall(g, tx + 6, ty + 32, 4.6, c, 1); drawCritterBall(g, bx + 3, y - 21, 4, GOLD, 1); });
  for (const s of [-1, 1]) block(g, x + s * 33 - 3, y - 38, 6, 38, MARBLE); block(g, x - 38, y - 33, 76, 7, GOLD); block(g, x - 38, y - 9, 76, 7, MARBLE);
});
/** A wicker basket with its lid up and somebody looking out. */
export const creel = (x: number, y: number, fish: number, wicker = 0xc89a5a): Piece => at(x, y, 62, 52, (g) => {
  shadow(g, x, y + 2, 46, 9, 0.28); oval(g, x + 2, y - 36, 41, 13, INK); oval(g, x + 2, y - 37, 37, 10, lit(wicker, 0.1));
  drawCritterOrb(g, x - 2, y - 24, 11, fish, 1); drawCritterEyes(g, x - 1, y - 26, 10, -0.6, 1); cut(g, [{ x: x - 3, y: y - 34 }, { x: x + 3, y: y - 41 }, { x: x + 5, y: y - 32 }], dim(fish, 0.15), 1.2); drawCritterGlint(g, x - 2, y - 24, 11, 0.7);
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 22, y - 22, 44, 24, 8); g.fillStyle(wicker, 1); g.fillRoundedRect(x - 20, y - 20, 40, 20, 7); for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { g.fillStyle((r + i) % 2 ? dim(wicker, 0.28) : lit(wicker, 0.2), 1); g.fillRect(x - 17 + i * 4, y - 17 + r * 5.4, 3.4, 4); }
});
/** Nell's paper boats, pegged up to dry after the wax. */
export const boatLine = (x: number, y: number, w: number, tints: readonly number[]): Piece => at(x, y, w + 30, 86, (g) => {
  const l = x - w / 2, r = x + w / 2; shadow(g, x, y + 2, w, 9, 0.22); for (const p of [l, r]) { block(g, p - 3, y - 70, 6, 70, 0x5a4430); drawCritterBall(g, p, y - 73, 5, 0x9fd8ff, 1); }
  const sag = (k: number): number => y - 64 + Math.sin(k * Math.PI) * 10; g.lineStyle(2, 0x6a5a48, 1); g.beginPath(); g.moveTo(l, sag(0)); for (let i = 1; i <= 14; i++) g.lineTo(l + w * i / 14, sag(i / 14)); g.strokePath();
  tints.forEach((c, i) => { const k = (i + 0.6) / (tints.length + 0.2), bx = l + w * k, by = sag(k); block(g, bx - 1.5, by - 4, 3, 9, 0xd8b078, 1); cut(g, [{ x: bx, y: by + 5 }, { x: bx + 7, y: by + 20 }, { x: bx - 7, y: by + 20 }], lit(c, 0.3), 1.3); cut(g, [{ x: bx - 17, y: by + 17 }, { x: bx - 7, y: by + 21 }, { x: bx + 7, y: by + 21 }, { x: bx + 17, y: by + 17 }, { x: bx + 10, y: by + 31 }, { x: bx - 10, y: by + 31 }], c, 1.3); g.lineStyle(1.2, 0xffffff, 0.8); g.lineBetween(bx, by + 8, bx, by + 30); });
});
/** A net hung on lantern poles, floats of blue glass with a little of the lake still in them. */
export const netRack = (x: number, y: number, w: number, float: number): Piece => at(x, y, w + 34, 92, (g) => {
  shadow(g, x, y + 2, w, 10, 0.24); const l = x - w / 2, r = x + w / 2, hi = (k: number): number => y - 62 + Math.sin(k * Math.PI) * 9, lo = (k: number): number => y - 12 - Math.sin(k * 9.4) * 4;
  for (const p of [l, r]) { block(g, p - 3, y - 72, 6, 72, 0x4a4650); g.fillStyle(0x3a5a8a, 1); g.fillRoundedRect(p - 7, y - 88, 14, 17, 4); g.fillStyle(0xdff6ff, 1); g.fillRoundedRect(p - 4, y - 85, 8, 11, 3); g.lineStyle(1.6, INK, 1); g.strokeRoundedRect(p - 7, y - 88, 14, 17, 4); }
  g.lineStyle(1.5, 0x7a8a9a, 0.95); const n = Math.round(w / 9); for (let i = 0; i < n; i++) for (const s of [0, 1]) { const a = (i + s) / n, b = (i + 1 - s) / n; for (let q = 0; q < 4; q++) g.lineBetween(l + w * a, hi(a) + (lo(a) - hi(a)) * q / 4, l + w * b, hi(b) + (lo(b) - hi(b)) * (q + 1) / 4); }
  g.lineStyle(3, 0x4a5a6a, 1); g.beginPath(); g.moveTo(l, hi(0)); for (let i = 1; i <= 12; i++) g.lineTo(l + w * i / 12, hi(i / 12)); g.strokePath(); for (let i = 1; i < 7; i++) drawCritterBall(g, l + w * i / 7, lo(i / 7), 4.8, i % 2 ? float : 0xdff6ff, 1);
});
/** Enchanted lures in a glass case. They hang in the air, and one of them has noticed you. */
export const lureCase = (x: number, y: number, lures: readonly number[]): Piece => at(x, y, 120, 96, (g) => {
  const w = 30 + lures.length * 17, l = x - w / 2; shadow(g, x, y + 2, w, 11, 0.3); block(g, l + 4, y - 30, w - 8, 30, 0x3c4aa8, 3); for (let i = 0; i < 3; i++) star(g, x - 20 + i * 20, y - 15, 7, GOLD); block(g, l, y - 36, w, 8, GOLD);
  g.fillStyle(0x1e2050, 0.9); g.fillRoundedRect(l + 3, y - 82, w - 6, 46, 7); lures.forEach((c, i) => { const px = l + 23 + i * 17, py = y - 58 + Math.sin(i * 2.1) * 9; glow(g, px, py, 9, c, 0.16, 2); cut(g, [{ x: px - 7, y: py }, { x: px - 13, y: py - 5 }, { x: px - 13, y: py + 5 }], lit(c, 0.3), 1); drawCritterOrb(g, px, py, 6.4, c, 1); drawCritterEyes(g, px + 1, py - 1, 5.4, i % 2 ? 0 : 1.1, 1); g.lineStyle(1.6, 0xe8f0ff, 1); g.beginPath(); g.arc(px + 1, py + 9, 3.4, 0, 2.6); g.strokePath(); });
  g.fillStyle(0xdcf2fb, 0.16); g.fillRoundedRect(l + 3, y - 82, w - 6, 46, 7); g.lineStyle(2.4, GOLD, 1); g.strokeRoundedRect(l + 3, y - 82, w - 6, 46, 7); g.lineStyle(3, 0xffffff, 0.55); g.lineBetween(l + 11, y - 74, l + 11, y - 52);
});
/** Three bowls on a bench, and a word going round in each of them. */
export const bowlBench = (x: number, y: number, fish: readonly number[]): Piece => at(x, y, 130, 76, (g) => {
  const w = 20 + fish.length * 32, l = x - w / 2; shadow(g, x, y + 2, w, 11, 0.28); for (const s of [l + 6, l + w - 15]) block(g, s, y - 20, 9, 20, MARBLE); block(g, l, y - 27, w, 9, MARBLE);
  fish.forEach((c, i) => { const px = l + 26 + i * 32, py = y - 41; oval(g, px, py, 29, 27, INK); oval(g, px, py, 26, 24, 0xe8f8ff); oval(g, px, py + 3, 24, 18, 0x8ad0ff); oval(g, px, py - 5, 20, 5, 0xc8f0ff); cut(g, [{ x: px - 6, y: py + 3 }, { x: px - 11, y: py - 1 }, { x: px - 11, y: py + 7 }], lit(c, 0.25), 0.9); drawCritterOrb(g, px, py + 3, 5.6, c, 1); drawCritterEyes(g, px + 1, py + 2, 5, i, 1); g.lineStyle(1.4, 0xfff0a0, 1); g.strokeCircle(px + 6, py - 2, 1.8); oval(g, px - 7, py - 5, 4, 9, 0xffffff, 0.8); oval(g, px, py - 13, 17, 5, 0xffffff, 0.85); });
});

// ── The Workshop's basin ───────────────────────────────────────────────

/** A dry-dock cut into the flags and let fill: gold-nosed steps, mooring rings and deep clean water. For the ground layer. */
export function basin(g: G, r: Rect, stone: number, rng: () => number): void {
  g.fillStyle(0x000000, 0.16); g.fillRoundedRect(r.x - 20, r.y - 14, r.w + 46, r.h + 42, 22);
  for (const [k, c] of [[20, dim(stone, 0.4)], [18, stone], [8, dim(stone, 0.2)], [4, dim(stone, 0.45)]] as const) { g.fillStyle(c, 1); g.fillRoundedRect(r.x - k, r.y - k, r.w + k * 2, r.h + k * 2, 18); }
  g.lineStyle(2, GOLD, 0.9); g.strokeRoundedRect(r.x - 13, r.y - 13, r.w + 26, r.h + 26, 16); for (let x = r.x + 24; x < r.x + r.w - 8; x += 58) for (const y of [r.y - 18, r.y + r.h + 9]) { g.lineStyle(1.6, dim(stone, 0.35), 0.8); g.lineBetween(x, y, x, y + 9); }
  g.fillStyle(0x1e4a6a, 1); g.fillRoundedRect(r.x, r.y, r.w, r.h, 12); g.fillStyle(0x0e2c44, 0.55); g.fillRoundedRect(r.x + 3, r.y, r.w - 6, 22, 10);
  for (const [k, c, a] of [[20, 0x2a6a8c, 0.7], [44, 0x3a88a8, 0.5]] as const) { g.fillStyle(c, a); g.fillRoundedRect(r.x + k, r.y + k * 0.6 + 8, r.w - k * 2, r.h - k - 8, 14); }
  for (let i = 0; i < 26; i++) { const x = r.x + 16 + rng() * (r.w - 56), y = r.y + 26 + rng() * (r.h - 34), l = 10 + rng() * 22; g.lineStyle(2, 0xd8f4ff, 0.25 + rng() * 0.35); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * 0.5, y - 2); g.lineTo(x + l, y); g.strokePath(); }
  for (let i = 0; i < 4; i++) { const y = r.y + 4 + i * 7; g.fillStyle(mixC(stone, 0x1e4a6a, i * 0.22), 1); g.fillRect(r.x + 24, y, 62 - i * 6, 7); g.fillStyle(GOLD, 0.9 - i * 0.2); g.fillRect(r.x + 24, y + 5, 62 - i * 6, 1.8); }
  for (const x of [r.x + 130, r.x + r.w - 46]) { oval(g, x, r.y - 8, 12, 12, dim(GOLD, 0.4)); g.lineStyle(3, GOLD, 1); g.strokeCircle(x, r.y - 2, 6); }
}
/** A figurehead waiting for its ship: a sun in a crown of oars, very pleased to be looked at. */
export const figurehead = (x: number, y: number, c: number): Piece => at(x, y, 90, 120, (g) => {
  shadow(g, x, y + 3, 66, 13, 0.3); block(g, x - 26, y - 16, 52, 16, MARBLE, 3); block(g, x - 20, y - 24, 40, 8, GOLD); cut(g, [{ x: x - 12, y: y - 24 }, { x: x + 12, y: y - 24 }, { x: x + 8, y: y - 56 }, { x: x - 10, y: y - 56 }], 0x8a5a34); for (let i = 0; i < 3; i++) { g.lineStyle(2, GOLD, 1); g.beginPath(); g.arc(x, y - 32 - i * 8, 7, 0.2, 2.9); g.strokePath(); }
  for (let i = 0; i < 11; i++) { const a = Math.PI + i * Math.PI / 10, r = i % 2 ? 31 : 38, cx = x + Math.cos(a) * r, cy = y - 74 + Math.sin(a) * r; cut(g, [{ x: x + Math.cos(a - 0.13) * 18, y: y - 74 + Math.sin(a - 0.13) * 18 }, { x: cx, y: cy }, { x: x + Math.cos(a + 0.13) * 18, y: y - 74 + Math.sin(a + 0.13) * 18 }], i % 2 ? 0xff9a3a : GOLD, 1.4); }
  drawCritterOrb(g, x, y - 72, 22, c, 1); drawCritterEyes(g, x + 1, y - 75, 20, 0.5, 1); g.lineStyle(2.6, INK, 1); g.beginPath(); g.arc(x + 1, y - 66, 8, 0.3, 2.84); g.strokePath(); for (const s of [-1, 1]) { oval(g, x + s * 14, y - 66, 7, 4.6, 0xff8a5a, 0.7); drawCritterBall(g, x + s * 24, y - 52, 6.5, c, 1); } drawCritterGlint(g, x, y - 72, 22, 0.9);
});
/** A ship no longer than your arm, under glass: how the great powers are tried out first. `power` is the colour of what it is doing. */
export const shipModel = (x: number, y: number, power: number): Piece => at(x, y, 110, 104, (g) => {
  shadow(g, x, y + 3, 80, 13, 0.3); for (const s of [-1, 1]) block(g, x + s * 30 - 4, y - 32, 8, 32, WOOD); block(g, x - 42, y - 40, 84, 9, WOOD); glow(g, x, y - 62, 30, power, 0.1, 3); oval(g, x, y - 44, 70, 13, 0x3a88a8); oval(g, x - 6, y - 45, 40, 4, 0xd8f4ff, 0.8);
  cut(g, [{ x: x - 24, y: y - 56 }, { x: x + 27, y: y - 58 }, { x: x + 17, y: y - 45 }, { x: x - 18, y: y - 45 }], 0x8a5a34, 1.6); for (let i = 0; i < 3; i++) oval(g, x - 12 + i * 11, y - 51, 4, 4, power); bar(g, { x: x - 1, y: y - 57 }, { x: x - 1, y: y - 84 }, 2, WOOD); cut(g, [{ x: x + 2, y: y - 83 }, { x: x + 20, y: y - 62 }, { x: x + 2, y: y - 62 }], MARBLE, 1.3); cut(g, [{ x: x - 4, y: y - 79 }, { x: x - 17, y: y - 62 }, { x: x - 4, y: y - 62 }], lit(power, 0.3), 1.3); star(g, x + 8, y - 69, 4.4, power);
  g.fillStyle(0xdcf2fb, 0.2); g.fillRoundedRect(x - 39, y - 95, 78, 55, { tl: 30, tr: 30, bl: 3, br: 3 }); g.lineStyle(2.2, 0x8fb8cc, 1); g.strokeRoundedRect(x - 39, y - 95, 78, 55, { tl: 30, tr: 30, bl: 3, br: 3 }); g.lineStyle(3.4, 0xffffff, 0.75); g.beginPath(); g.arc(x - 12, y - 70, 19, 3.3, 4.3); g.strokePath(); drawCritterBall(g, x, y - 98, 4, GOLD, 1);
});
/** Chain, an anchor leaned on it, and a gull who was here first. */
export const anchorHeap = (x: number, y: number, metal = 0x6a7078): Piece => at(x, y, 110, 80, (g) => {
  shadow(g, x, y + 2, 84, 13, 0.3); for (let r = 2; r >= 0; r--) for (let i = 0; i < 6 - r; i++) { const px = x - 30 + i * 12 + r * 6, py = y - 6 - r * 9; g.lineStyle(6.6, INK, 1); g.strokeEllipse(px, py, 15, 9); g.lineStyle(3.4, mixC(metal, GOLD, (i + r) % 3 ? 0.1 : 0.5), 1); g.strokeEllipse(px, py, 15, 9); }
  bar(g, { x: x + 15, y: y - 62 }, { x: x + 27, y: y - 8 }, 6, metal); bar(g, { x: x + 8, y: y - 47 }, { x: x + 29, y: y - 52 }, 5, WOOD); g.lineStyle(9, INK, 1); g.beginPath(); g.arc(x + 23, y - 24, 21, 0.1, 2.6); g.strokePath(); g.lineStyle(5.4, metal, 1); g.beginPath(); g.arc(x + 23, y - 24, 21, 0.1, 2.6); g.strokePath(); g.lineStyle(3.6, GOLD, 1); g.strokeCircle(x + 14, y - 67, 6);
  const gx = x - 16, gy = y - 31; for (const s of [-1, 1]) drawCritterBall(g, gx + s * 4, gy, 2.6, 0xff9a3a, 1); drawCritterOrb(g, gx, gy - 11, 10.5, 0xffffff, 1); cut(g, [{ x: gx - 2, y: gy - 13 }, { x: gx - 16, y: gy - 9 }, { x: gx - 3, y: gy - 5 }], 0xa8b4c4, 1.2); poly(g, [{ x: gx + 8, y: gy - 14 }, { x: gx + 18, y: gy - 10 }, { x: gx + 8, y: gy - 8 }], 0xffa83a); drawCritterEyes(g, gx + 1, gy - 13, 9, 0, 1);
});
