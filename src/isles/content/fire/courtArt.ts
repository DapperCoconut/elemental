import type { Pt, Rect } from '../../IslesTypes';
import { dim, type G, lit, mixC, shadow } from '../../art/IsleArt';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../../elements/kits/ElementVisuals';
import { drawMat } from '../../../skills/MatArt';

/** What Brandmark's courts work with: gardens, a mine yard and the banks of its two strange waters. Each court passes its own colours in. */

const INK = 0x140d10;
export const poly = (g: G, pts: Pt[], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts as Phaser.Geom.Point[], true); };
/** A solid block: dark outline, one light edge on top. */
export function slab(g: G, x: number, y: number, w: number, h: number, c: number, r = 2): void {
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 1);
  g.fillStyle(c, 1); g.fillRoundedRect(x, y, w, h, r);
  g.fillStyle(lit(c, 0.28), 0.8); g.fillRect(x + 2, y + 1, w - 4, Math.max(1.5, Math.min(4, h * 0.18)));
}
/** A bar between two points with an outline. */
export function rod(g: G, a: Pt, b: Pt, w: number, c: number): void {
  g.lineStyle(w + 3.5, INK, 1); g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(w, c, 1); g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(Math.max(1, w * 0.3), lit(c, 0.3), 0.8); g.lineBetween(a.x - w * 0.2, a.y - w * 0.2, b.x - w * 0.2, b.y - w * 0.2);
}

// ── Gardens ────────────────────────────────────────────────────────────

/** Dug ground with a kerb round it, a trodden path between the two rows, and whatever has seeded itself along the edge. */
export function gardenGround(g: G, r: Rect, o: { soil: number; kerb: number; path: number; sprig: number }, rng: () => number): void {
  g.fillStyle(0x000000, 0.25); g.fillRoundedRect(r.x - 10, r.y - 6, r.w + 20, r.h + 20, 20);
  g.fillStyle(dim(o.soil, 0.35), 1); g.fillRoundedRect(r.x - 5, r.y - 5, r.w + 10, r.h + 10, 16);
  g.fillStyle(o.soil, 1); g.fillRoundedRect(r.x, r.y, r.w, r.h, 12);
  for (let y = r.y + 12; y < r.y + r.h - 6; y += 11) {
    g.lineStyle(3, dim(o.soil, 0.24), 0.8); g.beginPath(); g.moveTo(r.x + 9, y);
    for (let x = r.x + 9; x <= r.x + r.w - 9; x += 24) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 2);
    g.strokePath();
  }
  for (let i = 0; i < r.w * r.h / 420; i++) { g.fillStyle(rng() < 0.5 ? lit(o.soil, 0.16) : dim(o.soil, 0.3), 0.8); g.fillEllipse(r.x + 8 + rng() * (r.w - 16), r.y + 8 + rng() * (r.h - 16), 3 + rng() * 5, 2 + rng() * 2.4); }
  const mid = r.y + r.h / 2;
  g.fillStyle(o.path, 0.75); g.fillRoundedRect(r.x + 4, mid - 11, r.w - 8, 22, 9);
  for (let x = r.x + 20; x < r.x + r.w - 14; x += 30) { g.fillStyle(lit(o.path, 0.14), 0.9); g.fillEllipse(x + rng() * 8, mid - 4 + rng() * 8, 20, 9); g.fillStyle(dim(o.path, 0.25), 0.6); g.fillEllipse(x + rng() * 8, mid + 4, 14, 3); }
  // The kerb, open at both ends of the path.
  const stone = (x: number, y: number, w: number): void => { g.fillStyle(INK, 0.9); g.fillRoundedRect(x - 1.5, y - 1.5, w + 3, 13, 4); g.fillStyle(mixC(o.kerb, rng() < 0.5 ? 0x000000 : 0xffffff, rng() * 0.16), 1); g.fillRoundedRect(x, y, w, 10, 3); g.fillStyle(lit(o.kerb, 0.35), 0.7); g.fillRect(x + 2, y + 1, w - 4, 2); };
  for (let x = r.x - 4; x < r.x + r.w - 12; x += 27) { stone(x, r.y - 8, 24); stone(x + 5, r.y + r.h - 2, 24); }
  for (const x of [r.x - 9, r.x + r.w - 5]) for (let y = r.y + 4; y < r.y + r.h - 12; y += 14) if (Math.abs(y + 5 - mid) > 18) stone(x, y, 14);
  for (let i = 0; i < 20; i++) { const x = r.x + rng() * r.w, y = rng() < 0.5 ? r.y + 4 : r.y + r.h - 1; for (const a of [-0.5, 0, 0.5]) { g.lineStyle(1.8, mixC(o.sprig, 0xffffff, rng() * 0.2), 0.9); g.lineBetween(x, y, x + Math.sin(a) * 9, y - 9 * Math.cos(a)); } }
}

/** A woven hurdle: posts with rods threaded through them. `w` wide, standing on y. */
export function hurdle(g: G, x: number, y: number, w: number, wood: number): void {
  const n = Math.max(2, Math.round(w / 22));
  g.fillStyle(0x000000, 0.28); g.fillEllipse(x + w / 2, y + 2, w + 8, 9);
  for (let k = 0; k < 4; k++) {
    const yy = y - 6 - k * 6.4;
    for (const [lw, c, dy] of [[6.4, INK, 0], [4.2, k % 2 ? wood : dim(wood, 0.16), 0], [1.2, lit(wood, 0.3), -1.2]] as const) {
      g.lineStyle(lw, c, 1); g.beginPath(); g.moveTo(x, yy + dy);
      for (let i = 1; i <= n * 4; i++) g.lineTo(x + w * i / (n * 4), yy + dy + Math.sin(i * Math.PI / 4 + k * Math.PI) * 1.8);
      g.strokePath();
    }
  }
  for (let i = 0; i <= n; i++) { const px = x + w * i / n; slab(g, px - 2.5, y - 33 - (i % 2) * 3, 5, 34 + (i % 2) * 3, dim(wood, 0.24), 2); }
}

export interface ScarecrowLook { coat: number; trim: number; sack: number; straw: number; hat: 'tithe' | 'candle' | 'miner' }
/** A scarecrow with a stuffed sack for a head. It has been dressed by somebody with a grudge. */
export function scarecrow(g: G, x: number, y: number, o: ScarecrowLook): void {
  shadow(g, x, y + 2, 50, 12);
  rod(g, { x, y }, { x, y: y - 66 }, 6, 0x7a5430); rod(g, { x: x - 35, y: y - 50 }, { x: x + 35, y: y - 54 }, 5, 0x7a5430);
  for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { g.lineStyle(2.2, i % 2 ? o.straw : dim(o.straw, 0.2), 1); g.lineBetween(x + s * 33, y - 52, x + s * 45, y - 50 + i * 5 - s * 2); }
  // The coat hangs off the crossbar, with a patch and three buttons.
  poly(g, [{ x: x - 34, y: y - 61 }, { x: x + 34, y: y - 63 }, { x: x + 33, y: y - 44 }, { x: x + 15, y: y - 42 }, { x: x + 19, y: y - 13 }, { x: x - 19, y: y - 13 }, { x: x - 15, y: y - 42 }, { x: x - 34, y: y - 42 }], INK);
  poly(g, [{ x: x - 31, y: y - 58 }, { x: x + 31, y: y - 60 }, { x: x + 30, y: y - 47 }, { x: x + 12, y: y - 45 }, { x: x + 16, y: y - 16 }, { x: x - 16, y: y - 16 }, { x: x - 12, y: y - 45 }, { x: x - 31, y: y - 45 }], o.coat);
  poly(g, [{ x: x + 1, y: y - 59 }, { x: x + 31, y: y - 60 }, { x: x + 30, y: y - 47 }, { x: x + 12, y: y - 45 }, { x: x + 16, y: y - 16 }, { x: x + 1, y: y - 16 }], dim(o.coat, 0.16));
  g.fillStyle(o.trim, 1); g.fillRect(x - 15, y - 21, 30, 4); for (let i = 0; i < 3; i++) g.fillCircle(x, y - 48 + i * 9, 2.2);
  g.fillStyle(lit(o.coat, 0.28), 1); g.fillRect(x + 4, y - 36, 9, 9); g.lineStyle(1.2, o.trim, 1); g.strokeRect(x + 4, y - 36, 9, 9);
  for (let i = -3; i <= 3; i++) { g.lineStyle(2, i % 2 ? o.straw : dim(o.straw, 0.22), 1); g.lineBetween(x + i * 4, y - 15, x + i * 5.4, y - 5 - Math.abs(i)); }
  const hy = y - 76, r = 15.5;
  for (let i = -3; i <= 3; i++) { g.lineStyle(2.2, i % 2 ? o.straw : dim(o.straw, 0.2), 1); g.lineBetween(x + i * 3, hy + r - 3, x + i * 5.2, hy + r + 7); }
  drawCritterOrb(g, x, hy, r, o.sack, 1);
  drawCritterEyes(g, x, hy, r, 0.4, 1, { brow: -0.5 });
  g.lineStyle(1.8, INK, 0.9); g.beginPath(); g.arc(x + 1, hy + 11, 6, Math.PI * 1.15, Math.PI * 1.85); g.strokePath(); for (let i = -1; i <= 1; i++) g.lineBetween(x + 1 + i * 3.4, hy + 3.4, x + 1 + i * 3.4, hy + 7.4);
  drawCritterGlint(g, x, hy, r, 0.8);
  const top = hy - r * 0.72;
  if (o.hat === 'tithe') {
    poly(g, [{ x: x - 25, y: top + 5 }, { x: x - 13, y: top - 11 }, { x: x + 12, y: top - 14 }, { x: x + 26, y: top + 3 }, { x: x, y: top + 9 }], INK);
    poly(g, [{ x: x - 21, y: top + 4 }, { x: x - 11, y: top - 8 }, { x: x + 10, y: top - 11 }, { x: x + 22, y: top + 2 }, { x: x, y: top + 6 }], dim(o.coat, 0.3));
    g.lineStyle(2, o.trim, 1); g.lineBetween(x - 20, top + 4, x, top + 6.5); g.lineBetween(x, top + 6.5, x + 21, top + 2);
  } else if (o.hat === 'candle') {
    g.fillStyle(INK, 1); g.fillEllipse(x, top + 4, 46, 12); g.fillStyle(0xe0b35a, 1); g.fillEllipse(x, top + 3, 42, 8);
    slab(g, x - 7, top - 21, 14, 23, 0xf4e4bc, 4); g.fillStyle(0xf4e4bc, 1); g.fillEllipse(x - 8, top - 6, 5, 11); g.fillEllipse(x + 7, top - 10, 5, 9);
    g.lineStyle(2, INK, 1); g.lineBetween(x, top - 21, x, top - 27);
  } else { g.fillStyle(INK, 1); g.slice(x, top + 4, 17, Math.PI, 0, false); g.fillPath(); g.fillStyle(o.trim, 1); g.slice(x, top + 3, 14, Math.PI, 0, false); g.fillPath(); g.fillStyle(INK, 1); g.fillRect(x - 19, top + 2, 38, 4); }
}

/** A soot crow, as round as everything else that lives here. It is not scared. */
export function crow(g: G, x: number, y: number, t: number, s = 1): void {
  const hop = Math.max(0, Math.sin(t * 1.3)) ** 8 * 7, yy = y - 8 * s - hop, peck = Math.sin(t * 0.7) > 0.86 ? 1 : 0;
  for (const k of [-1, 1]) drawCritterBall(g, x + k * 4 * s, y - 1 - hop * 0.6, 2.6 * s, 0xd8903a, 1);
  poly(g, [{ x: x - 5 * s, y: yy }, { x: x - 19 * s, y: yy - 5 * s }, { x: x - 17 * s, y: yy + 3 * s }], 0x16141c);
  drawCritterOrb(g, x, yy + peck * 2, 8.5 * s, 0x3a3644, 1); drawCritterEyes(g, x + 1.5 * s, yy + peck * 2, 8.5 * s, 0.2 + peck, 1);
  poly(g, [{ x: x + 7 * s, y: yy - 2 * s + peck * 2 }, { x: x + 16 * s, y: yy + 1 * s + peck * 6 }, { x: x + 7 * s, y: yy + 3 * s + peck * 2 }], 0xe8a84a); drawCritterGlint(g, x, yy + peck * 2, 8.5 * s, 0.7);
}

/** Spade, fork and hoe leaning on a rail, and a bucket under them. */
export function toolRail(g: G, x: number, y: number, wood: number): void {
  shadow(g, x, y + 2, 66, 12);
  for (const s of [-1, 1]) slab(g, x + s * 27 - 3, y - 42, 6, 44, dim(wood, 0.3)); slab(g, x - 32, y - 40, 64, 6, wood);
  rod(g, { x: x - 20, y: y - 2 }, { x: x - 14, y: y - 56 }, 3.4, 0xb08850); poly(g, [{ x: x - 28, y: y - 15 }, { x: x - 13, y: y - 14 }, { x: x - 15, y: y + 1 }, { x: x - 20, y: y + 5 }, { x: x - 27, y: y }], INK); poly(g, [{ x: x - 26, y: y - 13 }, { x: x - 15, y: y - 12 }, { x: x - 17, y: y }, { x: x - 20, y: y + 2 }, { x: x - 25, y: y - 1 }], 0xa8b0bc);
  rod(g, { x: x + 1, y: y - 10 }, { x: x + 3, y: y - 58 }, 3.4, 0xa87c48); for (const k of [-1, 0, 1]) { g.lineStyle(4, INK, 1); g.lineBetween(x + 1 + k * 5, y - 12, x + k * 5, y + 3); g.lineStyle(2, 0xa8b0bc, 1); g.lineBetween(x + 1 + k * 5, y - 12, x + k * 5, y + 2); } g.lineStyle(4, 0xa8b0bc, 1); g.lineBetween(x - 5, y - 12, x + 7, y - 12);
  rod(g, { x: x + 20, y: y }, { x: x + 15, y: y - 60 }, 3.4, 0xb08850); poly(g, [{ x: x + 11, y: y - 62 }, { x: x + 27, y: y - 58 }, { x: x + 25, y: y - 51 }, { x: x + 13, y: y - 56 }], INK); poly(g, [{ x: x + 13, y: y - 60 }, { x: x + 25, y: y - 57 }, { x: x + 24, y: y - 53 }, { x: x + 14, y: y - 57 }], 0xa8b0bc);
  poly(g, [{ x: x + 24, y: y - 13 }, { x: x + 44, y: y - 13 }, { x: x + 41, y: y + 5 }, { x: x + 27, y: y + 5 }], INK); poly(g, [{ x: x + 26, y: y - 11 }, { x: x + 42, y: y - 11 }, { x: x + 39, y: y + 3 }, { x: x + 29, y: y + 3 }], 0x6a7482); g.fillStyle(0x3a2418, 1); g.fillEllipse(x + 34, y - 11, 15, 5);
}

/** A water butt with a spigot and a tin can under it. */
export function waterButt(g: G, x: number, y: number, wood: number, water: number): void {
  shadow(g, x, y + 2, 48, 13);
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 20, y - 46, 40, 48, 8); for (let i = 0; i < 5; i++) { g.fillStyle(i % 2 ? wood : dim(wood, 0.14), 1); g.fillRect(x - 17 + i * 7, y - 43, 6.2, 43); }
  for (const yy of [-36, -10]) { g.fillStyle(0x2a2624, 1); g.fillRect(x - 19, y + yy, 38, 4); g.fillStyle(0x8a8a92, 0.7); g.fillRect(x - 19, y + yy, 38, 1.4); }
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 45, 40, 13); g.fillStyle(water, 1); g.fillEllipse(x, y - 45, 34, 9); g.fillStyle(0xffffff, 0.4); g.fillEllipse(x - 6, y - 46, 11, 2.4);
  g.fillStyle(0xc8a050, 1); g.fillRect(x + 17, y - 18, 9, 4); g.fillRect(x + 23, y - 18, 3, 7);
  slab(g, x + 18, y - 9, 15, 13, 0x7a8a94, 3); g.lineStyle(2.6, INK, 1); g.lineBetween(x + 33, y - 3, x + 41, y - 10); g.strokeCircle(x + 20, y - 10, 5);
}

/** A barrow tipped back on its legs, with whatever is on it as a round heap. */
export function barrow(g: G, x: number, y: number, wood: number, load: number, rng: () => number): void {
  shadow(g, x, y + 3, 78, 13);
  rod(g, { x: x + 12, y: y - 14 }, { x: x + 50, y: y - 25 }, 4, dim(wood, 0.15)); rod(g, { x: x + 19, y: y - 10 }, { x: x + 24, y: y + 1 }, 4, dim(wood, 0.3));
  for (let i = 0; i < 15; i++) { const a = rng() * Math.PI, q = rng(); g.fillStyle(INK, 1); const px = x - 3 + Math.cos(a) * 22 * q, py = y - 26 - Math.sin(a) * 12 * q; g.fillCircle(px, py, 7.4); g.fillStyle(mixC(load, rng() < 0.5 ? 0x000000 : 0xffffff, rng() * 0.25), 1); g.fillCircle(px, py, 5.6); }
  poly(g, [{ x: x - 33, y: y - 29 }, { x: x + 28, y: y - 29 }, { x: x + 20, y: y - 7 }, { x: x - 18, y: y - 7 }], INK); poly(g, [{ x: x - 29, y: y - 26 }, { x: x + 24, y: y - 26 }, { x: x + 18, y: y - 10 }, { x: x - 17, y: y - 10 }], wood); g.fillStyle(lit(wood, 0.25), 0.8); g.fillRect(x - 29, y - 26, 53, 3); g.lineStyle(1.4, dim(wood, 0.35), 1); g.lineBetween(x - 23, y - 18, x + 21, y - 18);
  g.fillStyle(INK, 1); g.fillCircle(x - 27, y - 5, 10.5); g.fillStyle(0x8a8a92, 1); g.fillCircle(x - 27, y - 5, 7.6); g.fillStyle(wood, 1); g.fillCircle(x - 27, y - 5, 5.6); for (let i = 0; i < 3; i++) { g.lineStyle(1.8, INK, 1); g.lineBetween(x - 27 - Math.cos(i) * 6, y - 5 - Math.sin(i) * 6, x - 27 + Math.cos(i) * 6, y - 5 + Math.sin(i) * 6); }
}

/** A cold frame: glass over seedlings, propped open a hand's width. */
export function coldFrame(g: G, x: number, y: number, wood: number, sprout: number): void {
  shadow(g, x, y + 2, 76, 13);
  slab(g, x - 34, y - 22, 68, 24, wood, 3); g.fillStyle(0x2c2018, 1); g.fillRect(x - 30, y - 25, 60, 9);
  for (let i = 0; i < 8; i++) { const sx = x - 26 + i * 7.4; for (const k of [-1, 1]) { g.fillStyle(i % 3 ? sprout : lit(sprout, 0.25), 1); g.fillEllipse(sx + k * 2.4, y - 26 - (i % 2) * 2, 5, 3.6); } }
  poly(g, [{ x: x - 36, y: y - 30 }, { x: x + 36, y: y - 30 }, { x: x + 32, y: y - 52 }, { x: x - 32, y: y - 52 }], INK); poly(g, [{ x: x - 32, y: y - 33 }, { x: x + 32, y: y - 33 }, { x: x + 29, y: y - 49 }, { x: x - 29, y: y - 49 }], 0x9ac8d4, 0.85);
  for (const k of [-10, 10]) rod(g, { x: x + k, y: y - 32 }, { x: x + k * 0.92, y: y - 50 }, 1.8, wood); poly(g, [{ x: x - 28, y: y - 35 }, { x: x - 20, y: y - 35 }, { x: x - 12, y: y - 48 }, { x: x - 19, y: y - 48 }], 0xffffff, 0.45);
  rod(g, { x: x + 33, y: y - 20 }, { x: x + 33, y: y - 32 }, 2, wood);
}

// ── A mine's yard ──────────────────────────────────────────────────────

/** Broken rock tipped off the end of a plank, with a little ore nobody noticed. */
export function spoilHeap(g: G, x: number, y: number, w: number, rock: number, ores: readonly string[], rng: () => number): void {
  shadow(g, x, y + 3, w * 1.1, w * 0.2);
  const h = w * 0.42;
  for (let row = 5; row >= 0; row--) {
    const k = row / 5, ww = w * 0.5 * (1 - k * 0.86);
    for (let i = 0; i < 9 - row; i++) {
      const px = x + (i / Math.max(1, 8 - row) * 2 - 1) * ww + (rng() - 0.5) * 8, py = y - k * h - rng() * 5, r = 9 + rng() * 6, n = 6, a0 = rng() * 6;
      const pts = Array.from({ length: n }, (_, j) => { const a = a0 + j / n * 6.283, q = r * (0.8 + rng() * 0.35); return { x: Math.cos(a) * q, y: Math.sin(a) * q * 0.82 }; });
      poly(g, pts.map((p) => ({ x: px + p.x * 1.2, y: py + p.y * 1.2 })), INK); poly(g, pts.map((p) => ({ x: px + p.x, y: py + p.y })), mixC(rock, rng() < 0.5 ? 0x000000 : 0xffffff, rng() * 0.2)); poly(g, pts.map((p) => ({ x: px + p.x * 0.5 - r * 0.16, y: py + p.y * 0.42 - r * 0.24 })), lit(rock, 0.34), 0.7);
    }
  }
  ores.forEach((o, i) => drawMat(g, o, x + (i - (ores.length - 1) / 2) * w * 0.24, y - h * (0.2 + (i % 2) * 0.3), 8));
}

/** Pit props sawn to length and stacked with their ends to you. */
export function propStack(g: G, x: number, y: number, cols: number, wood: number): void {
  const r = 8.5;
  shadow(g, x, y + 3, cols * r * 2.3, 13);
  for (const s of [-1, 1]) slab(g, x + s * (cols * r + 6) - 3, y - 48, 6, 50, dim(wood, 0.35));
  for (let row = 0; row < 3; row++) for (let i = 0; i < cols - row % 2; i++) { const px = x - (cols - 1 - row % 2) * r + i * r * 2, py = y - r - row * r * 1.72; g.fillStyle(INK, 1); g.fillCircle(px, py, r + 1); g.fillStyle(dim(wood, 0.3), 1); g.fillCircle(px, py, r - 0.6); g.fillStyle(lit(wood, 0.28), 1); g.fillCircle(px, py, r - 2.2); g.lineStyle(1.2, dim(wood, 0.1), 1); g.strokeCircle(px + 0.6, py, r * 0.46); g.fillStyle(dim(wood, 0.2), 1); g.fillCircle(px + 0.6, py, 1.2); }
}

/** A tub on rails, heaped with one thing. */
export function oreTub(g: G, x: number, y: number, body: number, ore: string, rng: () => number): void {
  shadow(g, x, y + 3, 66, 13);
  for (let i = 0; i < 8; i++) drawMat(g, ore, x - 21 + (i % 5) * 10.5 + rng() * 3, y - 36 - (i > 4 ? 9 : 0) - rng() * 3, 8.5);
  poly(g, [{ x: x - 33, y: y - 34 }, { x: x + 33, y: y - 34 }, { x: x + 25, y: y - 7 }, { x: x - 25, y: y - 7 }], INK); poly(g, [{ x: x - 29, y: y - 31 }, { x: x + 29, y: y - 31 }, { x: x + 22, y: y - 10 }, { x: x - 22, y: y - 10 }], body); g.fillStyle(lit(body, 0.3), 0.9); g.fillRect(x - 30, y - 31, 60, 4);
  for (const k of [-16, 0, 16]) { g.fillStyle(dim(body, 0.35), 1); g.fillRect(x + k - 1.5, y - 27, 3, 17); g.fillStyle(lit(body, 0.45), 1); g.fillCircle(x + k, y - 24, 1.6); }
  for (const k of [-15, 15]) { g.fillStyle(INK, 1); g.fillCircle(x + k, y - 4, 8); g.fillStyle(0x6a707a, 1); g.fillCircle(x + k, y - 4, 5.6); g.fillStyle(INK, 1); g.fillCircle(x + k, y - 4, 2); }
}
export function rails(g: G, pts: Pt[]): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    for (let d = 0; d < len; d += 15) { const x = a.x + ux * d, y = a.y + uy * d; g.lineStyle(7, INK, 0.7); g.lineBetween(x - uy * 17, y + ux * 17, x + uy * 17, y - ux * 17); g.lineStyle(4.6, 0x6a4628, 1); g.lineBetween(x - uy * 16, y + ux * 16, x + uy * 16, y - ux * 16); }
    for (const s of [-1, 1]) { g.lineStyle(5, INK, 1); g.lineBetween(a.x - uy * 10 * s, a.y + ux * 10 * s, b.x - uy * 10 * s, b.y + ux * 10 * s); g.lineStyle(2.6, 0xa0a8b4, 1); g.lineBetween(a.x - uy * 10 * s, a.y + ux * 10 * s, b.x - uy * 10 * s, b.y + ux * 10 * s); }
  }
}

// ── By the water ───────────────────────────────────────────────────────

/** A net hung to dry between two poles, with cork floats along the top. */
export function netRack(g: G, x: number, y: number, w: number, pole: number, net: number): void {
  shadow(g, x, y + 2, w + 16, 12);
  for (const s of [-1, 1]) rod(g, { x: x + s * w / 2, y }, { x: x + s * (w / 2 - 3), y: y - 74 }, 5, pole);
  const sag = (u: number): number => Math.sin(u * Math.PI) * 11, cols = Math.round(w / 11);
  g.lineStyle(1.5, net, 0.95);
  for (let i = 0; i < cols; i++) for (let k = 0; k < 5; k++) { const u0 = i / cols, u1 = (i + 1) / cols, x0 = x - w / 2 + w * u0, x1 = x - w / 2 + w * u1, y0 = y - 68 + sag(u0) + k * 10, y1 = y - 68 + sag(u1) + k * 10; g.lineBetween(x0, y0, x1, y1 + 10); g.lineBetween(x1, y1, x0, y0 + 10); }
  g.lineStyle(3, INK, 1); g.beginPath(); g.moveTo(x - w / 2, y - 70); for (let i = 1; i <= 12; i++) g.lineTo(x - w / 2 + w * i / 12, y - 70 + sag(i / 12)); g.strokePath();
  for (let i = 1; i < 7; i++) { const u = i / 7; g.fillStyle(INK, 1); g.fillCircle(x - w / 2 + w * u, y - 70 + sag(u), 5.4); g.fillStyle(i % 2 ? 0xe8a05a : 0xe8e0cc, 1); g.fillCircle(x - w / 2 + w * u, y - 70 + sag(u), 3.8); }
}

/** Fish split and hung over a slow fire, or only hung. Each has an eye and regrets. */
export function fishRack(g: G, x: number, y: number, pole: number, fish: readonly number[], coals = 0): void {
  shadow(g, x, y + 2, 92, 13);
  for (const s of [-1, 1]) { rod(g, { x: x + s * 46, y }, { x: x + s * 36, y: y - 62 }, 4.4, pole); rod(g, { x: x + s * 28, y }, { x: x + s * 38, y: y - 62 }, 4.4, pole); }
  rod(g, { x: x - 46, y: y - 60 }, { x: x + 46, y: y - 60 }, 4.4, lit(pole, 0.1));
  if (coals) { g.fillStyle(INK, 1); g.fillEllipse(x, y - 3, 44, 14); for (let i = 0; i < 9; i++) { g.fillStyle(i % 3 ? coals : lit(coals, 0.5), 1); g.fillCircle(x - 15 + (i * 11) % 32, y - 5 + (i % 3) * 2, 3.4); } }
  fish.forEach((c, i) => { const fx = x - 29 + i * (58 / Math.max(1, fish.length - 1)), fy = y - 40 + (i % 2) * 2; g.lineStyle(1.6, 0xd8c8a0, 1); g.lineBetween(fx, y - 60, fx, fy - 13); poly(g, [{ x: fx - 6, y: fy - 16 }, { x: fx + 6, y: fy - 16 }, { x: fx, y: fy - 7 }], INK); g.fillStyle(INK, 1); g.fillEllipse(fx, fy + 2, 13, 26); g.fillStyle(c, 1); g.fillEllipse(fx, fy + 2, 9.6, 22); poly(g, [{ x: fx - 4, y: fy - 14.5 }, { x: fx + 4, y: fy - 14.5 }, { x: fx, y: fy - 8 }], dim(c, 0.2)); g.fillStyle(lit(c, 0.5), 0.8); g.fillEllipse(fx - 1.6, fy + 1, 2.8, 13); g.fillStyle(0xffffff, 1); g.fillCircle(fx + 1.4, fy + 8, 2.5); g.fillStyle(INK, 1); g.fillCircle(fx + 1.6, fy + 8.6, 1.2); });
}

/** A wicker creel with its lid off and tails over the rim. */
export function creel(g: G, x: number, y: number, wicker: number, fish: number): void {
  shadow(g, x, y + 2, 42, 11);
  for (const k of [-1, 0, 1]) { poly(g, [{ x: x + k * 9, y: y - 22 }, { x: x + k * 11 - 7, y: y - 38 - Math.abs(k) * -4 }, { x: x + k * 11, y: y - 33 }, { x: x + k * 11 + 7, y: y - 39 - Math.abs(k) * -4 }], INK); poly(g, [{ x: x + k * 9, y: y - 23 }, { x: x + k * 11 - 5, y: y - 36 + Math.abs(k) * 4 }, { x: x + k * 11, y: y - 31 }, { x: x + k * 11 + 5, y: y - 37 + Math.abs(k) * 4 }], k ? fish : lit(fish, 0.25)); }
  poly(g, [{ x: x - 21, y: y - 25 }, { x: x + 21, y: y - 25 }, { x: x + 16, y: y + 3 }, { x: x - 16, y: y + 3 }], INK); poly(g, [{ x: x - 18, y: y - 22 }, { x: x + 18, y: y - 22 }, { x: x + 14, y: y }, { x: x - 14, y: y }], wicker);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) { g.fillStyle((i + k) % 2 ? dim(wicker, 0.24) : lit(wicker, 0.16), 1); g.fillRect(x - 15 + i * 5.2, y - 20 + k * 5, 4.4, 3.6); }
  g.fillStyle(lit(wicker, 0.25), 1); g.fillRect(x - 20, y - 24, 40, 3.4);
}

/** Three rods stood in a holder, lines loose. */
export function rodStand(g: G, x: number, y: number, wood: number, lines: readonly number[]): void {
  shadow(g, x, y + 2, 46, 10);
  lines.forEach((c, i) => { const s = i - (lines.length - 1) / 2, a = { x: x + s * 11, y: y - 8 }, b = { x: x + s * 22 + 5, y: y - 88 + Math.abs(s) * 8 }; rod(g, a, b, 3, c); g.lineStyle(1.3, 0xffffff, 0.6); g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x + 8, b.y + 24); g.lineTo(b.x + 3, b.y + 42); g.strokePath(); g.fillStyle(INK, 1); g.fillCircle(a.x + (b.x - a.x) * 0.24, a.y - 19, 5); g.fillStyle(0xd8b060, 1); g.fillCircle(a.x + (b.x - a.x) * 0.24, a.y - 19, 3.4); });
  slab(g, x - 24, y - 20, 48, 22, wood, 3); g.fillStyle(dim(wood, 0.4), 1); g.fillRect(x - 20, y - 12, 40, 3);
}
