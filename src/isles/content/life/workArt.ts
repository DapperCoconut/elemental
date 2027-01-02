import type { AreaPainter, Pt, Rect } from '../../IslesTypes';
import { dim, type G, lit, mixC, shadow } from '../../art/IsleArt';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../../elements/kits/ElementVisuals';
import { drawMat } from '../../../skills/MatArt';

/**
 * What Thornwild's courts work with: garden plots, the yard of the Underbones, the banks of the Ford and the Treacle Pool, and the
 * Heartwood slips. Each court passes its own colours in. Everything stands on its (x, y).
 */

type Piece = NonNullable<AreaPainter['pieces']>[number];
const INK = 0x16100c;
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

/** A low fence of split stakes, `w` wide. */
export const stakes = (x: number, y: number, w: number, wood: number, tip = lit(wood, 0.3)): Piece => at(x + w / 2, y, w + 16, 50, (g, rng) => {
  shadow(g, x + w / 2, y + 1, w, 8, 0.25);
  bar(g, { x, y: y - 11 }, { x: x + w, y: y - 11 }, 3.5, dim(wood, 0.2)); bar(g, { x, y: y - 22 }, { x: x + w, y: y - 23 }, 3.5, dim(wood, 0.1));
  const n = Math.max(2, Math.round(w / 15));
  for (let i = 0; i <= n; i++) {
    const px = x + w * i / n, h = 29 + rng() * 6, t = (rng() - 0.5) * 3;
    poly(g, [{ x: px - 5.5, y: y + 2 }, { x: px - 5.5 + t, y: y - h }, { x: px + t, y: y - h - 8 }, { x: px + 5.5 + t, y: y - h }, { x: px + 5.5, y: y + 2 }], INK);
    poly(g, [{ x: px - 3.5, y }, { x: px - 3.5 + t, y: y - h + 1 }, { x: px + t, y: y - h - 5 }, { x: px + 3.5 + t, y: y - h + 1 }, { x: px + 3.5, y }], i % 3 ? wood : dim(wood, 0.14));
    g.fillStyle(tip, 0.9); g.fillTriangle(px - 2.6 + t, y - h + 1, px + t, y - h - 4, px + 2.6 + t, y - h + 1);
  }
});

export interface ScareLook { coat: number; trim: number; hat: 'flower' | 'cap' | 'straw'; hatC: number }
/** A scarecrow with a turnip for a head, and the bird it has not scared. */
export const scarecrow = (x: number, y: number, o: ScareLook): Piece => at(x, y, 110, 110, (g, rng) => {
  shadow(g, x, y + 2, 44, 10, 0.3);
  bar(g, { x, y }, { x, y: y - 66 }, 5, 0x6e4c2c); bar(g, { x: x - 34, y: y - 50 }, { x: x + 34, y: y - 54 }, 4.5, 0x7c5832);
  const coat = [{ x: x - 30, y: y - 58 }, { x: x + 30, y: y - 62 }, { x: x + 32, y: y - 46 }, { x: x + 13, y: y - 43 }, { x: x + 17, y: y - 15 }, { x: x + 7, y: y - 19 }, { x, y: y - 12 }, { x: x - 8, y: y - 19 }, { x: x - 16, y: y - 14 }, { x: x - 13, y: y - 42 }, { x: x - 32, y: y - 42 }];
  poly(g, coat.map((p) => ({ x: x + (p.x - x) * 1.09, y: y - 38 + (p.y - y + 38) * 1.1 })), INK); poly(g, coat, o.coat);
  poly(g, [{ x: x - 12, y: y - 42 }, { x: x - 2, y: y - 44 }, { x: x - 2, y: y - 14 }, { x: x - 8, y: y - 19 }, { x: x - 16, y: y - 14 }], dim(o.coat, 0.18));
  for (let i = 0; i < 3; i++) { g.fillStyle(o.trim, 1); g.fillCircle(x + 2, y - 47 + i * 9, 2.2); }
  block(g, x + 4, y - 34, 9, 9, lit(o.coat, 0.25), 1);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { g.lineStyle(2, mixC(0xe8cc74, 0x8a6a2a, rng() * 0.5), 1); const hy = y - 52 - s * 2; g.lineBetween(x + s * 31, hy, x + s * (39 + rng() * 6), hy - 6 + i * 3.4); }
  // The turnip.
  drawCritterOrb(g, x, y - 76, 15, 0xe8d8d0, 1); g.fillStyle(0xb06a9a, 0.55); g.fillEllipse(x, y - 86, 24, 9);
  g.fillStyle(INK, 1); g.fillTriangle(x - 9, y - 79, x - 2, y - 79, x - 5.5, y - 73); g.fillTriangle(x + 9, y - 79, x + 2, y - 79, x + 5.5, y - 73);
  g.lineStyle(2, INK, 1); g.beginPath(); g.moveTo(x - 7, y - 68); for (let i = 1; i <= 6; i++) g.lineTo(x - 7 + i * 2.4, y - 68 + (i % 2 ? 3 : 0)); g.strokePath();
  if (o.hat === 'cap') { g.fillStyle(INK, 1); g.fillEllipse(x, y - 89, 36, 15); g.fillStyle(o.hatC, 1); g.fillEllipse(x, y - 90, 32, 13); for (const [dx, dy] of [[-8, -92], [3, -94], [10, -90]]) { g.fillStyle(0xf4ecd8, 1); g.fillCircle(x + dx, y + dy, 2.6); } } else {
    g.fillStyle(INK, 1); g.fillEllipse(x, y - 87, 50, 13); g.fillStyle(o.hatC, 1); g.fillEllipse(x, y - 88, 46, 10); g.fillStyle(INK, 1); g.fillRoundedRect(x - 13, y - 103, 26, 17, 7); g.fillStyle(lit(o.hatC, 0.08), 1); g.fillRoundedRect(x - 11, y - 101, 22, 14, 6); g.fillStyle(o.trim, 1); g.fillRect(x - 12, y - 92, 24, 4);
    if (o.hat === 'flower') for (let i = 0; i < 6; i++) { const a = i * 1.047; g.fillStyle(0xfff4f8, 1); g.fillCircle(x + 9 + Math.cos(a) * 4, y - 93 + Math.sin(a) * 4, 2.8); if (i === 5) { g.fillStyle(0xffd24a, 1); g.fillCircle(x + 9, y - 93, 2.6); } }
  }
  rook(g, x - 30, y - 50);
});

/** A rook, feet on y. */
function rook(g: G, x: number, y: number, s = 1): void {
  const r = 9 * s, c = 0x3a3c4e;
  poly(g, [{ x: x - r * 0.6, y: y - r * 0.9 }, { x: x - r * 1.9, y: y - r * 0.1 }, { x: x - r * 0.6, y: y - r * 0.3 }], dim(c, 0.4));
  for (const q of [-1, 1]) drawCritterBall(g, x + q * 3.4 * s, y - 1.5 * s, 2.4 * s, 0xe0a040, 1);
  drawCritterOrb(g, x, y - r * 1.15, r, c, 1);
  poly(g, [{ x: x + r * 0.7, y: y - r * 1.5 }, { x: x + r * 1.75, y: y - r * 1.05 }, { x: x + r * 0.7, y: y - r * 0.85 }], 0xe0a040);
  drawCritterEyes(g, x, y - r * 1.15, r, 0, 1); drawCritterGlint(g, x, y - r * 1.15, r, 0.7);
}

/** Spade, rake, hoe and a hanging basket on a rail. */
export const toolRail = (x: number, y: number, wood: number): Piece => at(x, y, 110, 70, (g) => {
  shadow(g, x, y + 2, 78, 10, 0.28);
  for (const s of [-1, 1]) block(g, x + s * 34 - 3, y - 46, 6, 48, dim(wood, 0.2)); bar(g, { x: x - 38, y: y - 42 }, { x: x + 38, y: y - 42 }, 4, wood);
  const steel = 0xb8c2cc;
  bar(g, { x: x - 24, y: y - 48 }, { x: x - 22, y: y - 18 }, 3, 0xa87a4a); poly(g, [{ x: x - 29, y: y - 19 }, { x: x - 15, y: y - 19 }, { x: x - 16, y: y - 6 }, { x: x - 22, y: y }, { x: x - 28, y: y - 6 }], INK); poly(g, [{ x: x - 27, y: y - 17 }, { x: x - 17, y: y - 17 }, { x: x - 18, y: y - 7 }, { x: x - 22, y: y - 3 }, { x: x - 26, y: y - 7 }], steel);
  bar(g, { x: x - 4, y: y - 50 }, { x: x - 4, y: y - 9 }, 3, 0xa87a4a); bar(g, { x: x - 13, y: y - 8 }, { x: x + 5, y: y - 8 }, 3, steel); for (let i = 0; i < 5; i++) { g.lineStyle(2, steel, 1); g.lineBetween(x - 12 + i * 4, y - 6, x - 12 + i * 4, y - 1); }
  bar(g, { x: x + 11, y: y - 49 }, { x: x + 9, y: y - 8 }, 3, 0xa87a4a); bar(g, { x: x + 9, y: y - 8 }, { x: x + 17, y: y - 4 }, 4, steel);
  g.lineStyle(2, 0xd8c8a0, 1); g.lineBetween(x + 24, y - 40, x + 24, y - 30); g.fillStyle(INK, 1); g.fillRoundedRect(x + 14, y - 31, 21, 16, 5); g.fillStyle(0xb88a50, 1); g.fillRoundedRect(x + 16, y - 29, 17, 12, 4); for (let i = 0; i < 4; i++) { g.lineStyle(1.3, 0x7a5428, 0.9); g.lineBetween(x + 18 + i * 4, y - 28, x + 18 + i * 4, y - 18); }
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

/** A slatted compost bin, steaming quietly, with a worm who likes it there. */
export const compostBin = (x: number, y: number, wood: number, heap: number): Piece => at(x, y, 90, 80, (g, rng) => {
  shadow(g, x, y + 3, 74, 13, 0.3);
  for (let i = 0; i < 26; i++) { const a = rng() * 3.14, r = rng() * 24; g.fillStyle([heap, dim(heap, 0.3), 0x7a8a3a, 0xb0783a][i % 4], 1); g.fillEllipse(x + Math.cos(a) * r * 1.1, y - 32 - Math.sin(a) * r * 0.8, 11, 7); }
  drawCritterBall(g, x + 9, y - 52, 4.2, 0xe89a9a, 1); drawCritterOrb(g, x + 12, y - 59, 6.5, 0xf0a8a4, 1); drawCritterEyes(g, x + 12, y - 59, 6.5, -2.4, 1);
  for (let r = 0; r < 4; r++) block(g, x - 32, y - 9 - r * 9, 64, 6, r % 2 ? wood : dim(wood, 0.12), 2);
  for (const s of [-1, 0, 1]) block(g, x + s * 30 - 3.5, y - 42, 7, 44, dim(wood, 0.26), 2);
});

/** A rain butt with its tap and a can under it. */
export const rainButt = (x: number, y: number, wood: number, water = 0x7ac0d8): Piece => at(x, y, 70, 60, (g) => {
  shadow(g, x + 4, y + 2, 56, 11, 0.3);
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 20, y - 46, 40, 48, 8); g.fillStyle(wood, 1); g.fillRoundedRect(x - 18, y - 44, 36, 44, 7); for (let i = 1; i < 5; i++) { g.lineStyle(1.3, dim(wood, 0.35), 0.8); g.lineBetween(x - 18 + i * 7.2, y - 42, x - 18 + i * 7.2, y - 2); }
  g.fillStyle(0x6a7078, 1); g.fillRect(x - 20, y - 34, 40, 4); g.fillRect(x - 20, y - 12, 40, 4);
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 45, 38, 12); g.fillStyle(water, 1); g.fillEllipse(x, y - 45, 33, 9); g.fillStyle(0xffffff, 0.5); g.fillEllipse(x - 6, y - 46, 12, 2.6);
  block(g, x + 24, y - 15, 16, 15, 0x8aa0a8, 3); bar(g, { x: x + 40, y: y - 8 }, { x: x + 48, y: y - 15 }, 2.6, 0x8aa0a8); g.lineStyle(2.6, INK, 1); g.strokeCircle(x + 32, y - 18, 6);
});

/** Bundles to take away: what a garden here gives. */
export const trug = (x: number, y: number, blooms: readonly number[], wicker = 0xb88a50): Piece => at(x, y, 60, 46, (g) => {
  shadow(g, x, y + 2, 48, 9, 0.3);
  blooms.forEach((c, i) => { const bx = x - 15 + i * 30 / Math.max(1, blooms.length - 1); g.lineStyle(2, 0x5a8a3a, 1); g.lineBetween(bx, y - 10, bx, y - 21 - (i % 2) * 5); drawCritterBall(g, bx, y - 23 - (i % 2) * 5, 5, c, 1); });
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 23, y - 16, 46, 18, 7); g.fillStyle(wicker, 1); g.fillRoundedRect(x - 21, y - 14, 42, 14, 6); for (let i = 0; i < 9; i++) { g.lineStyle(1.4, dim(wicker, 0.35), 0.9); g.lineBetween(x - 18 + i * 4.5, y - 13 + (i % 2) * 2, x - 18 + i * 4.5, y - 3); }
});

// ── The mine yard ──────────────────────────────────────────────────────

/** What came out and was not wanted, with the odd thing showing that should have been. */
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
  if (critter !== undefined) mole(g, x + 2, y - 36, critter); else for (let i = 0; i < 5; i++) drawMat(g, ore, x - 18 + i * 9, y - 32 - (i % 2) * 7, 9);
  poly(g, [{ x: x - 30, y: y - 33 }, { x: x + 30, y: y - 33 }, { x: x + 23, y: y - 7 }, { x: x - 23, y: y - 7 }], INK); poly(g, [{ x: x - 27, y: y - 31 }, { x: x + 27, y: y - 31 }, { x: x + 21, y: y - 9 }, { x: x - 21, y: y - 9 }], body); g.fillStyle(lit(body, 0.3), 0.8); g.fillRect(x - 27, y - 31, 54, 3);
  drawMat(g, ore, x, y - 19, 8); for (const s of [-1, 1]) { drawCritterBall(g, x + s * 14, y - 3, 6.5, 0x5a5a62, 1); g.fillStyle(0xd0d4dc, 1); g.fillCircle(x + s * 14, y - 3, 1.8); }
});
/** A mole in a candle hat, hands over the edge of whatever it is in. */
function mole(g: G, x: number, y: number, c: number): void {
  drawCritterOrb(g, x, y - 8, 16, c, 1); drawCritterEyes(g, x, y - 10, 15, 0.9, 1); drawCritterBall(g, x + 2, y - 4, 4, 0xf09aa0, 1); drawCritterGlint(g, x, y - 8, 16, 0.7);
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 21, 27, 9); g.fillStyle(0xd8a83a, 1); g.fillEllipse(x, y - 22, 24, 7); g.fillEllipse(x, y - 25, 17, 9); block(g, x - 2, y - 36, 4, 8, 0xf4ecd8, 1); g.fillStyle(0xffb03a, 1); g.fillCircle(x, y - 39, 3.4); g.fillStyle(0xfff0b0, 1); g.fillCircle(x, y - 38.4, 1.7);
  for (const s of [-1, 1]) drawCritterBall(g, x + s * 16, y + 3, 5.4, 0xf0b0a8, 1);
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

/** Fish on a line over a slow smoke, biggest in the middle. */
export const fishRack = (x: number, y: number, pole: number, fish: readonly number[]): Piece => at(x, y, 120, 80, (g) => {
  shadow(g, x, y + 2, 88, 11, 0.3);
  for (const s of [-1, 1]) { bar(g, { x: x + s * 46, y }, { x: x + s * 37, y: y - 62 }, 4, pole); bar(g, { x: x + s * 30, y }, { x: x + s * 41, y: y - 62 }, 4, dim(pole, 0.15)); }
  bar(g, { x: x - 46, y: y - 56 }, { x: x + 46, y: y - 56 }, 4, lit(pole, 0.1));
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
