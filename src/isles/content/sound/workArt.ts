import type { AreaPainter, Pt } from '../../IslesTypes';
import { dim, type G, lit, mixC, shadow } from '../../art/IsleArt';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../../elements/kits/ElementVisuals';
import { drawMat } from '../../../skills/MatArt';

/**
 * What Choirholm's courts work with, and everything a little bit musical: the yards of the Buried Organ and the Long Echo, the
 * stairs the Masquerade casts off from, and the bank of the Hush. The gardens are in `gardenArt.ts`. Each court passes its own
 * colours in. Everything stands on its (x, y).
 */

export type Piece = NonNullable<AreaPainter['pieces']>[number];
export const INK = 0x15121a;
const STEEL = 0xb8c0cc;
export const at = (x: number, y: number, w: number, h: number, draw: Piece['draw']): Piece => ({ x, y, w, h, draw });

export const poly = (g: G, pts: Pt[], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts as Phaser.Geom.Point[], true); };
/** A block with a dark edge, lit along the top and shaded along the bottom. */
export function block(g: G, x: number, y: number, w: number, h: number, c: number, r = 2): void {
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 1);
  g.fillStyle(c, 1); g.fillRoundedRect(x, y, w, h, r);
  g.fillStyle(lit(c, 0.28), 0.85); g.fillRect(x + 2, y + 1, Math.max(1, w - 4), Math.max(1.5, Math.min(3.5, h * 0.18)));
  g.fillStyle(dim(c, 0.3), 0.5); g.fillRect(x + 2, y + h - Math.min(4, h * 0.2), Math.max(1, w - 4), Math.min(3, h * 0.15));
}
export function bar(g: G, ax: number, ay: number, bx: number, by: number, w: number, c: number): void {
  g.lineStyle(w + 3.4, INK, 1); g.lineBetween(ax, ay, bx, by);
  g.lineStyle(w, c, 1); g.lineBetween(ax, ay, bx, by);
  g.lineStyle(Math.max(1, w * 0.3), lit(c, 0.32), 0.85); g.lineBetween(ax - w * 0.2, ay - w * 0.2, bx - w * 0.2, by - w * 0.2);
}
/** A quaver, about `s` tall, for painting on things. */
export function quaver(g: G, x: number, y: number, s: number, c: number, a = 1): void {
  g.fillStyle(c, a); g.fillEllipse(x, y, s * 0.55, s * 0.4);
  g.lineStyle(Math.max(1, s * 0.12), c, a); g.lineBetween(x + s * 0.25, y, x + s * 0.25, y - s * 0.9); g.lineBetween(x + s * 0.25, y - s * 0.9, x + s * 0.55, y - s * 0.55);
}

// ── The mine yards ─────────────────────────────────────────────────────

/** One organ pipe standing in the ground, its mouth cut, its top `h` above its foot. */
function pipe(g: G, x: number, y: number, w: number, h: number, c: number): void {
  g.fillStyle(INK, 1); g.fillRoundedRect(x - w / 2 - 2, y - h - 2, w + 4, h + 4, 3); g.fillTriangle(x - w / 2 - 2, y - 1, x + w / 2 + 2, y - 1, x, y + w * 0.5 + 2);
  g.fillStyle(c, 1); g.fillRect(x - w / 2, y - h, w, h);
  g.fillStyle(dim(c, 0.34), 1); g.fillRect(x + w * 0.18, y - h, w * 0.32, h);
  g.fillStyle(lit(c, 0.5), 0.9); g.fillRect(x - w * 0.34, y - h, w * 0.16, h);
  g.fillStyle(INK, 1); g.fillEllipse(x, y - h, w + 4, w * 0.5 + 4); g.fillStyle(lit(c, 0.2), 1); g.fillEllipse(x, y - h, w, w * 0.5); g.fillStyle(dim(c, 0.72), 1); g.fillEllipse(x, y - h, w * 0.7, w * 0.3);
  const my = y - Math.min(h * 0.42, 24);
  poly(g, [{ x: x - w * 0.3, y: my }, { x, y: my - w * 0.55 }, { x: x + w * 0.3, y: my }], INK); g.fillStyle(lit(c, 0.55), 1); g.fillRect(x - w * 0.32, my, w * 0.64, 2.4);
}

/**
 * The top of the Buried Organ where it comes out of the ground: a rank of pipes, sunk to their mouths and leaning as a hill has
 * leaned on them, with grass round their feet and a wren living in one.
 */
export const organRank = (x: number, y: number, heights: readonly number[], metal: number, turf: number, bird = true): Piece => at(x, y, heights.length * 22 + 40, 150, (g, rng) => {
  const w = heights.length * 20;
  shadow(g, x, y + 3, w + 18, 16, 0.34);
  heights.forEach((h, i) => pipe(g, x - w / 2 + 10 + i * 20, y - 2 + (i % 2) * 3, 16, h, mixC(metal, i % 3 ? 0xffe9a8 : 0x8a5a2a, 0.14)));
  for (let i = 0; i < w / 5; i++) { const px = x - w / 2 - 4 + i * 5.3 + rng() * 3, h = 7 + rng() * 9; g.lineStyle(2, mixC(turf, rng() < 0.5 ? 0x000000 : 0xffffff, rng() * 0.25), 1); g.lineBetween(px, y + 7, px + (rng() - 0.5) * 6, y + 7 - h); }
  if (bird) { const k = Math.floor(heights.length * 0.62), bx = x - w / 2 + 10 + k * 20, by = y - heights[k] - 6; drawCritterOrb(g, bx, by, 8, 0xa8764a, 1); drawCritterEyes(g, bx, by - 1, 8, 2.6, 1); g.fillStyle(0xf0b040, 1); g.fillTriangle(bx - 7, by - 1, bx - 13, by + 1, bx - 7, by + 3); g.lineStyle(3, 0x8a5a34, 1); g.lineBetween(bx + 6, by - 3, bx + 12, by - 11); drawCritterGlint(g, bx, by, 8, 0.7); }
});

/** What came out and was not wanted, `w` wide, with the odd thing showing that should have been. */
export const spoil = (x: number, y: number, w: number, rock: number, ores: readonly string[]): Piece => at(x, y, w + 30, w * 0.5 + 30, (g, rng) => {
  shadow(g, x, y + 3, w * 1.12, 17, 0.34); const h = w * 0.43;
  for (let row = 5; row >= 0; row--) {
    const ww = w * (1 - row * 0.155), n = Math.max(2, Math.round(ww / 16));
    for (let i = 0; i < n; i++) {
      const px = x - ww / 2 + ww * (i + 0.5) / n + (rng() - 0.5) * 7, py = y - row * h / 6 - 4, r = 8 + rng() * 6, c = mixC(rock, rng() < 0.5 ? 0x000000 : 0xffffff, rng() * 0.2), t = rng() * 0.6;
      const edge = (k: number): Pt[] => [0, 1, 2, 3, 4].map((q) => ({ x: px + Math.cos(t + q * 1.2566) * r * k, y: py + Math.sin(t + q * 1.2566) * r * k * 0.8 }));
      poly(g, edge(1.24), INK); poly(g, edge(1), c); poly(g, edge(0.55).map((p) => ({ x: p.x - r * 0.24, y: p.y - r * 0.3 })), lit(c, 0.24), 0.75);
    }
  }
  ores.forEach((m, i) => drawMat(g, m, x - w * 0.27 + i * w * 0.54 / Math.max(1, ores.length - 1), y - h * (0.24 + (i % 2) * 0.32), 10));
});

/** Pit props sawn to length and stacked, their rings showing, a bow saw left in the top one. */
export const propStack = (x: number, y: number, wood: number): Piece => at(x, y, 124, 74, (g) => {
  shadow(g, x, y + 3, 100, 14, 0.3);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) {
    const px = x - 36 + i * 18 + r * 9, py = y - 8 - r * 15;
    g.fillStyle(INK, 1); g.fillCircle(px, py, 10.4); g.fillStyle(dim(wood, 0.3), 1); g.fillCircle(px, py, 8.8); g.fillStyle(lit(wood, 0.28), 1); g.fillCircle(px, py, 6.6);
    g.lineStyle(1.2, dim(wood, 0.1), 1); g.strokeCircle(px, py, 4.4); g.strokeCircle(px + 0.6, py, 2);
  }
  for (const s of [-1, 1]) block(g, x + s * 50 - 2.5, y - 38, 5, 40, dim(wood, 0.35));
  g.lineStyle(4, INK, 1); g.beginPath(); g.arc(x + 2, y - 50, 19, Math.PI, 0, false); g.strokePath(); g.lineStyle(2, 0xb8503a, 1); g.beginPath(); g.arc(x + 2, y - 50, 19, Math.PI, 0, false); g.strokePath(); g.lineStyle(2, STEEL, 1); g.lineBetween(x - 17, y - 49, x + 21, y - 49);
});

/** A tub on the rails, heaped with ore, or with a mole in it who has been told to get out. */
export const oreTub = (x: number, y: number, body: number, ore: string, mole?: { fur: number; cap: number; braid: number }): Piece => at(x, y, 90, 84, (g) => {
  shadow(g, x, y + 4, 64, 12, 0.34);
  if (mole) {
    const mx = x + 2, my = y - 45;
    drawCritterOrb(g, mx, my, 17, mole.fur, 1); drawCritterEyes(g, mx, my - 2, 16, 0.9, 1); drawCritterBall(g, mx + 2, my + 4, 4.2, 0xf09aa0, 1); drawCritterGlint(g, mx, my, 17, 0.7);
    // A bandsman's cap, with a stub of candle where the plume was.
    block(g, mx - 13, my - 25, 26, 11, mole.cap, 3); g.fillStyle(mole.braid, 1); g.fillRect(mx - 13, my - 17, 26, 3); g.fillStyle(INK, 1); g.fillEllipse(mx, my - 12, 30, 6);
    block(g, mx - 2.5, my - 35, 5, 9, 0xf4ecd8, 1); g.fillStyle(0xffb03a, 1); g.fillCircle(mx, my - 39, 3.6); g.fillStyle(0xfff0b0, 1); g.fillCircle(mx, my - 38.4, 1.8);
    for (const s of [-1, 1]) drawCritterBall(g, mx + s * 17, my + 11, 5.6, 0xf0b0a8, 1);
  } else for (let i = 0; i < 9; i++) drawMat(g, ore, x - 20 + (i % 5) * 10, y - 32 - Math.floor(i / 5) * 9 - (i % 2) * 3, 9.5);
  poly(g, [{ x: x - 31, y: y - 33 }, { x: x + 31, y: y - 33 }, { x: x + 24, y: y - 6 }, { x: x - 24, y: y - 6 }], INK); poly(g, [{ x: x - 28, y: y - 31 }, { x: x + 28, y: y - 31 }, { x: x + 22, y: y - 8 }, { x: x - 22, y: y - 8 }], body);
  g.fillStyle(lit(body, 0.32), 0.85); g.fillRect(x - 28, y - 31, 56, 3.4); for (const s of [-1, 1]) { g.fillStyle(dim(body, 0.3), 1); g.fillRect(x + s * 14 - 2, y - 28, 4, 20); }
  quaver(g, x - 1, y - 14, 14, lit(body, 0.6), 0.9);
  for (const s of [-1, 1]) { drawCritterBall(g, x + s * 14, y - 3, 6.6, 0x5a5a66, 1); g.fillStyle(0xd0d4dc, 1); g.fillCircle(x + s * 14, y - 3, 1.9); }
});

/** A narrow railway, for the ground layer. */
export function track(g: G, pts: readonly Pt[], sleeper: number, rail = 0xa8b0bc): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
    for (let d = 6; d < l; d += 15) { const x = a.x + ux * d, y = a.y + uy * d; g.lineStyle(6, dim(sleeper, 0.5), 1); g.lineBetween(x - uy * 16, y + ux * 16 + 1.5, x + uy * 16, y - ux * 16 + 1.5); g.lineStyle(4, sleeper, 1); g.lineBetween(x - uy * 15, y + ux * 15, x + uy * 15, y - ux * 15); }
    for (const s of [-9, 9]) { g.lineStyle(4, 0x24222a, 1); g.lineBetween(a.x - uy * s, a.y + ux * s + 1.5, b.x - uy * s, b.y + ux * s + 1.5); g.lineStyle(2, rail, 1); g.lineBetween(a.x - uy * s, a.y + ux * s, b.x - uy * s, b.y + ux * s); }
  }
}
/** Trodden ground round a mine mouth, for the ground layer: chips, sawdust, boot marks. */
export function yardFloor(g: G, x: number, y: number, rx: number, ry: number, earth: number, rng: () => number): void {
  for (const [k, a] of [[1.16, 0.3], [1.06, 0.55], [1, 1]] as const) { g.fillStyle(k === 1 ? earth : dim(earth, 0.25), a); const pts: Pt[] = []; for (let i = 0; i < 30; i++) { const q = i / 30 * 6.283, w = k * (1 + Math.sin(q * 5 + x) * 0.05 + Math.sin(q * 3) * 0.04); pts.push({ x: x + Math.cos(q) * rx * w, y: y + Math.sin(q) * ry * w }); } poly(g, pts, k === 1 ? earth : dim(earth, 0.25), a); }
  for (let i = 0; i < rx * ry / 130; i++) { const q = rng() * 6.283, d = Math.sqrt(rng()) * 0.93, px = x + Math.cos(q) * rx * d, py = y + Math.sin(q) * ry * d; g.fillStyle(rng() < 0.5 ? lit(earth, 0.18) : dim(earth, 0.3), 0.75); g.fillEllipse(px, py, 3 + rng() * 6, 2 + rng() * 2.4); }
}

/** A pick, a shovel and a lamp leaned on a trestle, with a bucket. */
export const pickRail = (x: number, y: number, wood: number, lamp: number): Piece => at(x, y, 110, 74, (g) => {
  shadow(g, x, y + 2, 84, 11, 0.3);
  for (const s of [-1, 1]) { bar(g, x + s * 36, y, x + s * 30, y - 44, 4, dim(wood, 0.2)); bar(g, x + s * 24, y, x + s * 30, y - 44, 4, dim(wood, 0.1)); } bar(g, x - 38, y - 42, x + 38, y - 42, 5, wood);
  bar(g, x - 20, y - 1, x - 13, y - 52, 3.4, 0xa87a4a); g.lineStyle(7, INK, 1); g.beginPath(); g.arc(x - 13, y - 36, 19, -2.5, -0.65, false); g.strokePath(); g.lineStyle(4, STEEL, 1); g.beginPath(); g.arc(x - 13, y - 36, 19, -2.45, -0.7, false); g.strokePath();
  bar(g, x + 7, y - 50, x + 4, y - 16, 3.4, 0xa87a4a); poly(g, [{ x: x - 4, y: y - 19 }, { x: x + 12, y: y - 17 }, { x: x + 9, y: y - 2 }, { x: x + 2, y: y + 1 }, { x: x - 4, y: y - 5 }], INK); poly(g, [{ x: x - 2, y: y - 17 }, { x: x + 10, y: y - 15 }, { x: x + 7, y: y - 4 }, { x: x + 2, y: y - 2 }, { x: x - 2, y: y - 6 }], STEEL);
  g.lineStyle(2, INK, 1); g.lineBetween(x + 25, y - 40, x + 25, y - 32); g.fillStyle(lamp, 0.22); g.fillCircle(x + 25, y - 22, 17); block(g, x + 18, y - 32, 14, 18, 0x4a4c58, 3); g.fillStyle(lamp, 1); g.fillRoundedRect(x + 20.5, y - 29, 9, 11, 2); g.fillStyle(0xffffff, 0.8); g.fillRect(x + 22, y - 28, 2.4, 8);
});

/** A great ear trumpet turned to the mine: somebody listens down here for what the rock is saying, and writes it on a slate. */
export const earTrumpet = (x: number, y: number, metal: number, dark: number, slate: number): Piece => at(x, y, 130, 120, (g) => {
  shadow(g, x, y + 3, 84, 13, 0.34);
  bar(g, x - 20, y, x - 4, y - 50, 5, dark); bar(g, x + 16, y, x - 2, y - 50, 5, dark); bar(g, x - 2, y + 4, x - 2, y - 46, 5, lit(dark, 0.14));
  const a = { x: x + 30, y: y - 38 }, b = { x: x - 30, y: y - 84 };
  for (let i = 0; i <= 26; i++) { const k = i / 26, r = 4 + Math.pow(k, 2.3) * 26; g.fillStyle(INK, 1); g.fillCircle(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * 3.14) * 9, r + 2); }
  for (let i = 0; i <= 26; i++) { const k = i / 26, r = 4 + Math.pow(k, 2.3) * 26; g.fillStyle(mixC(dim(metal, 0.35), lit(metal, 0.3), k), 1); g.fillCircle(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * 3.14) * 9, r); }
  g.fillStyle(lit(metal, 0.35), 1); g.fillCircle(b.x, b.y, 29); g.fillStyle(dim(metal, 0.45), 1); g.fillCircle(b.x - 1, b.y, 24); g.fillStyle(dim(metal, 0.74), 1); g.fillCircle(b.x + 1, b.y + 1, 16); g.fillStyle(INK, 1); g.fillCircle(b.x + 3, b.y + 2, 8);
  drawCritterBall(g, a.x + 3, a.y + 1, 5.5, metal, 1);
  block(g, x + 26, y - 24, 26, 22, 0x6a4a30, 2); g.fillStyle(slate, 1); g.fillRect(x + 29, y - 21, 20, 16); for (let i = 0; i < 4; i++) { g.lineStyle(1.3, 0xf0f4f8, 0.9); g.lineBetween(x + 31 + i * 4, y - 17, x + 31 + i * 4, y - 9); } g.lineBetween(x + 29.5, y - 11, x + 45, y - 15);
});

/** A rock that rings: a pale block on two chocks with circles of sound coming off it, and the mallet it is rung with. */
export const ringStone = (x: number, y: number, rock: number, glowC: number): Piece => at(x, y, 110, 80, (g) => {
  shadow(g, x, y + 3, 78, 13, 0.34);
  for (const s of [-1, 1]) block(g, x + s * 22 - 6, y - 9, 12, 10, 0x6a5038, 2);
  const o = [{ x: x - 36, y: y - 14 }, { x: x - 30, y: y - 38 }, { x: x - 8, y: y - 50 }, { x: x + 20, y: y - 45 }, { x: x + 37, y: y - 25 }, { x: x + 30, y: y - 10 }, { x: x - 26, y: y - 8 }];
  poly(g, o.map((p) => ({ x: x + (p.x - x) * 1.07, y: y - 28 + (p.y - y + 28) * 1.1 })), INK); poly(g, o, rock); poly(g, [o[1], o[2], { x: x - 2, y: y - 30 }, { x: x - 20, y: y - 22 }], lit(rock, 0.25)); poly(g, [o[3], o[4], o[5], { x: x + 10, y: y - 20 }, { x: x - 2, y: y - 30 }], dim(rock, 0.24));
  for (const r of [7, 13, 20]) { g.lineStyle(2, glowC, 1 - r / 30); g.beginPath(); g.arc(x - 2, y - 30, r, -2.6, 0.5, false); g.strokePath(); } g.fillStyle(glowC, 1); g.fillCircle(x - 2, y - 30, 3);
  bar(g, x + 44, y - 2, x + 32, y - 30, 3, 0xa87a4a); block(g, x + 24, y - 38, 16, 11, 0xd8c8a8, 3);
});

// ── The water's edge ───────────────────────────────────────────────────

/** Crates and a barrel for loading, one lid off, a crab on guard. */
export const cargoStack = (x: number, y: number, wood: number, cloth: number, showing: string): Piece => at(x, y, 130, 90, (g) => {
  shadow(g, x, y + 3, 108, 15, 0.34);
  const crate = (cx: number, cy: number, s: number, c: number): void => { block(g, cx - s / 2, cy - s, s, s, c, 2); bar(g, cx - s / 2 + 4, cy - 4, cx + s / 2 - 4, cy - s + 4, 3, dim(c, 0.2)); for (const d of [0.12, 0.88]) { g.fillStyle(dim(c, 0.35), 0.8); g.fillRect(cx - s / 2, cy - s + s * d - 1, s, 2); } };
  crate(x - 30, y, 38, wood); crate(x + 11, y - 1, 34, dim(wood, 0.14)); crate(x - 16, y - 40, 28, lit(wood, 0.1));
  for (let i = 0; i < 4; i++) drawMat(g, showing, x + 1 + i * 7, y - 38 - (i % 2) * 5, 8);
  const bx = x + 47; g.fillStyle(INK, 1); g.fillRoundedRect(bx - 16, y - 37, 32, 39, 8); g.fillStyle(cloth, 1); g.fillRoundedRect(bx - 14, y - 35, 28, 35, 7); for (const d of [-28, -11]) { g.fillStyle(0x5a5a66, 1); g.fillRect(bx - 15, y + d, 30, 4); } g.fillStyle(INK, 1); g.fillEllipse(bx, y - 35, 29, 10); g.fillStyle(lit(cloth, 0.3), 1); g.fillEllipse(bx, y - 36, 25, 7);
  const cx = bx, cy = y - 44; for (const s of [-1, 1]) { drawCritterBall(g, cx + s * 11, cy + 1, 3.6, 0xe0603a, 1); g.lineStyle(2, 0xa03a20, 1); g.lineBetween(cx + s * 5, cy + 5, cx + s * 9, cy + 8); } drawCritterOrb(g, cx, cy, 8, 0xe8704a, 1); drawCritterEyes(g, cx, cy - 2, 8, 1.4, 1); drawCritterGlint(g, cx, cy, 8, 0.7);
});

/** The rail a crew hangs its faces on before it goes to sea: one hook has no mask on it. */
export const maskRail = (x: number, y: number, pole: number, masks: readonly number[], trim: number): Piece => at(x, y, masks.length * 30 + 50, 96, (g) => {
  const w = masks.length * 28 + 30; shadow(g, x, y + 2, w, 11, 0.3);
  for (const s of [-1, 1]) { block(g, x + s * (w / 2 - 4) - 3, y - 74, 6, 76, pole); drawCritterBall(g, x + s * (w / 2 - 4), y - 78, 5, trim, 1); } bar(g, x - w / 2 + 4, y - 64, x + w / 2 - 4, y - 64, 5, lit(pole, 0.12));
  for (let i = 0; i <= masks.length; i++) {
    const mx = x - w / 2 + 22 + i * (w - 44) / masks.length, my = y - 42 + (i % 2) * 5; g.lineStyle(1.6, trim, 1); g.lineBetween(mx - 5, y - 62, mx - 7, my - 8); g.lineBetween(mx + 5, y - 62, mx + 7, my - 8);
    const c = masks[i]; if (c === undefined) { g.fillStyle(0xf8f4e4, 1); g.fillRect(mx - 8, my - 9, 16, 12); g.lineStyle(1.2, 0x3a3040, 0.9); g.lineBetween(mx - 5, my - 5, mx + 5, my - 5); g.lineBetween(mx - 5, my - 1, mx + 3, my - 1); continue; }
    g.fillStyle(INK, 1); g.fillEllipse(mx, my, 25, 30); g.fillStyle(c, 1); g.fillEllipse(mx, my, 21, 26); g.fillStyle(lit(c, 0.35), 0.8); g.fillEllipse(mx - 4, my - 7, 9, 7);
    g.fillStyle(INK, 1); for (const s of [-1, 1]) g.fillEllipse(mx + s * 5, my - 2, 6, 4); if (i % 3 === 1) poly(g, [{ x: mx - 3, y: my + 1 }, { x: mx + 3, y: my + 1 }, { x: mx - 6, y: my + 15 }], dim(c, 0.2)); else { g.lineStyle(1.8, i % 2 ? 0xb03048 : INK, 1); g.beginPath(); g.arc(mx, my + 4, 5, i % 2 ? 3.5 : 0.3, i % 2 ? 5.9 : 2.8, false); g.strokePath(); }
    for (const q of [-1, 0, 1]) { g.fillStyle(trim, 1); g.fillTriangle(mx + q * 6 - 2.5, my - 12, mx + q * 6 + 2.5, my - 12, mx + q * 7, my - 19 + Math.abs(q) * 2); }
  }
});

/** A row of mooring poles in two colours, spiralled, each with a gilt ball. For the water's edge. */
export const mooringPole = (x: number, y: number, h: number, a: number, b: number): Piece => at(x, y, 34, h + 20, (g) => {
  shadow(g, x, y + 2, 20, 7, 0.3); block(g, x - 5, y - h, 10, h + 2, a, 3);
  for (let k = 4; k < h - 4; k += 14) poly(g, [{ x: x - 5, y: y - k }, { x: x + 5, y: y - k - 7 }, { x: x + 5, y: y - k - 13 }, { x: x - 5, y: y - k - 6 }], b); g.fillStyle(0xffffff, 0.35); g.fillRect(x - 3.5, y - h + 2, 2, h - 4); drawCritterBall(g, x, y - h - 5, 6, 0xe8c050, 1);
});

/** Rods with felt round their handles, leaned in a padded rack so that none of them can knock. */
export const quietRods = (x: number, y: number, wood: number, felt: number, floats: readonly number[]): Piece => at(x, y, 120, 110, (g) => {
  shadow(g, x, y + 2, 72, 11, 0.3);
  floats.forEach((c, i) => { const bx = x - 22 + i * 44 / Math.max(1, floats.length - 1), tx = bx + 15, ty = y - 90 + (i % 2) * 10; bar(g, bx, y - 2, tx, ty, 2.6, i % 2 ? 0xa8743c : 0xc8964e); block(g, bx - 1, y - 24, 8, 15, felt, 4); g.lineStyle(1.2, 0xf4ecd8, 0.8); g.lineBetween(tx, ty, tx + 5, ty + 32); drawCritterBall(g, tx + 5, ty + 34, 4.2, c, 1); });
  for (const s of [-1, 1]) { block(g, x + s * 32 - 3.5, y - 40, 7, 42, dim(wood, 0.2)); drawCritterBall(g, x + s * 32, y - 42, 6, felt, 1); }
  for (const d of [36, 11]) { block(g, x - 37, y - d, 74, 9, lit(felt, 0.06), 4); for (let i = 0; i < 6; i++) { g.lineStyle(1.3, dim(felt, 0.35), 0.8); g.lineBetween(x - 30 + i * 12, y - d + 1, x - 30 + i * 12, y - d + 8); } }
});

/** Three traps drying, wrapped in wool, with an old crab who has retired from being caught. */
export const trapPile = (x: number, y: number, wicker: number, wool: number): Piece => at(x, y, 120, 80, (g) => {
  shadow(g, x, y + 3, 92, 13, 0.32);
  const pot = (px: number, py: number): void => { g.fillStyle(INK, 1); g.fillRoundedRect(px - 21, py - 27, 42, 29, 12); g.fillStyle(dim(wicker, 0.62), 1); g.fillRoundedRect(px - 19, py - 25, 38, 25, 11); for (let i = 0; i < 8; i++) { g.lineStyle(2.4, i % 2 ? wicker : lit(wicker, 0.18), 1); g.lineBetween(px - 16 + i * 4.6, py - 2, px - 14 + i * 4, py - 24); } for (const d of [-20, -8]) { g.lineStyle(3, lit(wicker, 0.1), 1); g.lineBetween(px - 18, py + d, px + 18, py + d); } g.lineStyle(3.5, wool, 1); g.beginPath(); g.arc(px, py - 25, 7, 3.14, 0, false); g.strokePath(); };
  pot(x - 24, y); pot(x + 22, y); pot(x - 1, y - 26);
  const cx = x + 48, cy = y - 7; for (const s of [-1, 1]) { drawCritterBall(g, cx + s * 12, cy - 1, 4, 0x9a7ab0, 1); drawCritterBall(g, cx + s * 7, cy + 7, 2.4, 0x7a5a90, 1); } drawCritterOrb(g, cx, cy, 9, 0xa88ac0, 1); drawCritterEyes(g, cx, cy - 2, 9, 3.14, 1); g.lineStyle(2.2, wool, 1); g.beginPath(); g.arc(cx, cy - 2, 10.5, 3.3, 6.1, false); g.strokePath(); for (const s of [-1, 1]) drawCritterBall(g, cx + s * 10, cy - 3, 3.4, wool, 1);
});
