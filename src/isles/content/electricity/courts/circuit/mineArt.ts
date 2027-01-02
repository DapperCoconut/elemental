import type { Pt } from '../../../../IslesTypes';
import { dim, type G, lit, mixC } from '../../../../art/IsleArt';
import { INK, poly } from '../../courtArt';
import { COPPER, COPPER_LIT, GOLD, MASK, MASK_DARK, MASK_LIT, SOLDER } from './palette';

/** The way under the street: where the board has cracked and the isle's own black rock has come up through it, chips, screws and all. */

const ROCK = 0x2a2a36;

/** The crag, `w` wide and standing on y, with a low place left in the middle of it for the mouth. */
export function brokenBoard(g: G, x: number, y: number, w: number, rng: () => number): void {
  g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + 4, w + 40, 40);
  const top = (u: number): number => 96 + 70 * Math.abs(Math.sin(u * 7.3 + 0.6)) + 34 * Math.abs(u) - 30 * Math.exp(-u * u * 18);
  const n = Math.round(w / 34);
  // Three ranks of split columns, the back one tallest and darkest.
  for (let row = 2; row >= 0; row--) for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1 + (row % 2 ? 1 / n : 0); if (Math.abs(u) > 1) continue;
    const cx = x + u * w / 2, h = top(u) * (0.5 + row * 0.25) * (0.86 + rng() * 0.24), by = y - row * 5, hw = 22 + rng() * 5, tip = (rng() - 0.5) * 12, c = mixC(ROCK, 0x000000, row * 0.16 + rng() * 0.1);
    const col = [{ x: cx - hw, y: by }, { x: cx - hw + 3, y: by - h + 12 }, { x: cx - 5 + tip, y: by - h }, { x: cx + hw - 4, y: by - h + 15 }, { x: cx + hw, y: by }];
    poly(g, col.map((p) => ({ x: cx + (p.x - cx) * 1.12, y: p.y < by ? p.y - 3 : p.y + 2 })), INK); poly(g, col, c);
    poly(g, [col[1], col[2], { x: cx + 3 + tip, y: by - h + 20 }, { x: cx - hw + 8, y: by - h + 26 }], lit(c, 0.24)); poly(g, [{ x: cx + 5, y: by }, { x: cx + 3 + tip, y: by - h + 20 }, col[3], col[4]], dim(c, 0.3));
    if (rng() < 0.3) { g.lineStyle(2, COPPER, 0.9); g.beginPath(); let py = by - h * 0.8, px = cx - 6; g.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (k % 2 ? 1 : -1) * (4 + rng() * 5); py += h * 0.15; g.lineTo(px, py); } g.strokePath(); }
  }
  // Plates of the street, snapped off and standing on end.
  for (const [u, h, a, s] of [[-0.86, 74, -0.34, 1], [-0.52, 58, 0.24, 0.8], [0.5, 66, -0.2, 0.9], [0.88, 82, 0.3, 1]] as const) plate(g, x + u * w / 2, y + 2, 44 * s, h, a);
}

/** One plate of green board with its traces torn off short. */
function plate(g: G, x: number, y: number, w: number, h: number, a: number): void {
  const at = (px: number, py: number): Pt => ({ x: x + px * Math.cos(a) - py * Math.sin(a), y: y + px * Math.sin(a) + py * Math.cos(a) });
  const edge = [at(-w / 2, 2), at(-w / 2, -h * 0.8), at(-w * 0.26, -h), at(-w * 0.04, -h * 0.84), at(w * 0.2, -h * 0.97), at(w / 2, -h * 0.72), at(w / 2, 2)];
  poly(g, edge.map((p) => ({ x: p.x + 4, y: p.y - 1 })), 0xb8a878); poly(g, edge, INK);
  const in2 = [at(-w / 2 + 3, 0), at(-w / 2 + 3, -h * 0.78), at(-w * 0.26, -h + 5), at(-w * 0.04, -h * 0.79), at(w * 0.19, -h * 0.91), at(w / 2 - 3, -h * 0.69), at(w / 2 - 3, 0)];
  poly(g, in2, MASK_LIT); poly(g, [in2[0], in2[1], in2[2], in2[3], at(0, 0)], MASK);
  for (const [k, l] of [[-0.3, 0.72], [-0.12, 0.6], [0.1, 0.7], [0.3, 0.5]]) { const p = at(w * k, -4), q = at(w * k, -h * l * 0.7), r = at(w * k + 6, -h * l); g.lineStyle(3, COPPER, 1); g.lineBetween(p.x, p.y, q.x, q.y); g.lineBetween(q.x, q.y, r.x, r.y); g.lineStyle(1, COPPER_LIT, 0.9); g.lineBetween(p.x - 1, p.y, q.x - 1, q.y); g.fillStyle(SOLDER, 1); g.fillCircle(r.x, r.y, 3); g.fillStyle(MASK_DARK, 1); g.fillCircle(r.x, r.y, 1.2); }
  const c = at(w * 0.02, -h * 0.3); g.fillStyle(INK, 1); g.fillRect(c.x - 11, c.y - 7, 22, 14); g.fillStyle(0x1e2026, 1); g.fillRect(c.x - 9, c.y - 5, 18, 10); for (let i = 0; i < 4; i++) { g.fillStyle(GOLD, 1); g.fillRect(c.x - 8 + i * 5, c.y - 9, 2.4, 4); g.fillRect(c.x - 8 + i * 5, c.y + 5, 2.4, 4); }
}

/** The yard in front: cinders over the board, cracks running out of the rock, and a hazard stripe nobody has ever stood behind. */
export function yardGround(g: G, x: number, y: number, w: number, h: number, rng: () => number): void {
  g.fillStyle(MASK_DARK, 1); g.fillRoundedRect(x - 8, y - 8, w + 16, h + 16, 26); g.fillStyle(0x24262c, 1); g.fillRoundedRect(x, y, w, h, 20);
  for (let i = 0; i < w * h / 190; i++) { const k = rng(); g.fillStyle(k < 0.45 ? 0x3c3e46 : k < 0.9 ? 0x15161b : COPPER, k < 0.9 ? 0.8 : 0.9); g.fillEllipse(x + 8 + rng() * (w - 16), y + 8 + rng() * (h - 16), 2 + rng() * 5, 1.6 + rng() * 2.4); }
  for (let i = 0; i < 9; i++) { let px = x + w * (0.08 + i * 0.105), py = y + 4; g.lineStyle(3, 0x0c0c10, 0.9); g.beginPath(); g.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (rng() - 0.5) * 34; py += 9 + rng() * 15; g.lineTo(px, py); } g.strokePath(); }
  for (let px = x + 26; px < x + w - 30; px += 26) { g.fillStyle(Math.round((px - x) / 26) % 2 ? 0xe8c43a : 0x141418, 0.75); g.fillPoints([{ x: px, y: y + h - 13 }, { x: px + 14, y: y + h - 13 }, { x: px + 26, y: y + h - 4 }, { x: px + 12, y: y + h - 4 }] as Phaser.Geom.Point[], true); }
}
