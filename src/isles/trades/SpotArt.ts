import type Phaser from 'phaser';
import { dim, lit, mixC } from '../art/IsleArt';
import { drawKeg, drawMat } from '../../skills/MatArt';
import type { MineDef } from '../../skills/mine/Mines';

/** The benches, job boards and mine mouths that stand in the courts. Everything stands on (x, y). */

type G = Phaser.GameObjects.Graphics;
const INK = 0x140d10;
const plank = (g: G, x: number, y: number, w: number, h: number, c: number): void => { g.fillStyle(INK, 1); g.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, 3); g.fillStyle(c, 1); g.fillRoundedRect(x, y, w, h, 2); g.fillStyle(lit(c, 0.25), 0.8); g.fillRect(x + 2, y + 1, w - 4, Math.max(1.5, h * 0.2)); };

export function drawBench(g: G, x: number, y: number, accent: number, ready: boolean, t: number, near: boolean): void {
  const wood = 0x9a6638;
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + 6, 104, 20);
  // The tool wall behind it.
  for (const s of [-1, 1]) plank(g, x + s * 40 - 3, y - 74, 6, 72, dim(wood, 0.3)); plank(g, x - 44, y - 76, 88, 34, dim(wood, 0.15)); g.fillStyle(accent, 1); g.fillTriangle(x - 48, y - 76, x + 48, y - 76, x, y - 92); g.fillStyle(lit(accent, 0.35), 1); g.fillTriangle(x - 40, y - 78, x + 10, y - 78, x, y - 88);
  g.lineStyle(4, 0x6a4424, 1); g.lineBetween(x - 30, y - 50, x - 22, y - 68); g.lineStyle(5, 0xb8c0cc, 1); g.lineBetween(x - 31, y - 66, x - 14, y - 70); g.lineStyle(3, 0x6a4424, 1); g.lineBetween(x - 2, y - 48, x - 2, y - 62); g.fillStyle(0xb8c0cc, 1); g.fillRect(x - 9, y - 70, 14, 9); g.lineStyle(2.5, 0xc8d0dc, 1); g.strokeCircle(x + 22, y - 62, 6); g.lineBetween(x + 22, y - 56, x + 22, y - 46);
  // The bench, a vice at one end and something under way at the other.
  for (const s of [-1, 1]) plank(g, x + s * 38 - 5, y - 22, 10, 26, dim(wood, 0.25)); plank(g, x - 50, y - 32, 100, 12, lit(wood, 0.1)); plank(g, x - 34, y - 8, 68, 6, dim(wood, 0.2));
  g.fillStyle(INK, 1); g.fillRect(x - 46, y - 46, 18, 15); g.fillStyle(0x6a7482, 1); g.fillRect(x - 44, y - 44, 6, 12); g.fillRect(x - 36, y - 44, 6, 12); g.fillStyle(0xd0d8e4, 1); g.fillCircle(x - 48, y - 38, 3);
  drawMat(g, 'clinker', x + 4, y - 38, 7); drawMat(g, 'flax', x + 20, y - 39, 7); drawKeg(g, x + 38, y - 42, 9);
  if (near) { g.lineStyle(2, 0xffffff, 0.5); g.strokeRoundedRect(x - 54, y - 36, 108, 20, 5); }
  if (ready) { const k = Math.sin(t * 4) * 3; g.fillStyle(INK, 1); g.fillCircle(x, y - 108 + k, 13); g.fillStyle(0xffd24a, 1); g.fillCircle(x, y - 108 + k, 10.5); g.fillStyle(INK, 1); g.fillRect(x - 2, y - 115 + k, 4, 8.5); g.fillCircle(x, y - 102.5 + k, 2.2); }
}

export function drawJobBoard(g: G, x: number, y: number, accent: number, free: boolean, t: number, near: boolean): void {
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + 5, 84, 16);
  for (const s of [-1, 1]) plank(g, x + s * 32 - 4, y - 70, 8, 74, 0x6a4628);
  plank(g, x - 42, y - 68, 84, 48, 0xb08050); g.fillStyle(dim(accent, 0.2), 1); g.fillPoints([{ x: x - 52, y: y - 68 }, { x: x + 52, y: y - 68 }, { x: x + 42, y: y - 86 }, { x: x - 42, y: y - 86 }], true); g.fillStyle(accent, 1); g.fillPoints([{ x: x - 48, y: y - 70 }, { x: x + 48, y: y - 70 }, { x: x + 40, y: y - 83 }, { x: x - 40, y: y - 83 }], true);
  // Papers, lifting in the wind, each with its own mark on it.
  [[-28, -58, 0xfff4d8, 0xe8a04a], [-4, -60, 0xf4e4c0, 0x4ab8e8], [20, -57, 0xfff8e8, 0x7ac94a], [-18, -40, 0xf0dcb0, 0xd86ae0], [10, -40, 0xfff4d8, 0x6a8af0]].forEach(([dx, dy, c, m], i) => { const s = Math.sin(t * 2 + i * 1.7) * 1.6; g.fillStyle(0x3a2414, 0.35); g.fillRect(x + dx - 7, y + dy + 2, 18, 17); g.fillStyle(c, 1); g.fillPoints([{ x: x + dx - 9, y: y + dy }, { x: x + dx + 9, y: y + dy }, { x: x + dx + 9 + s, y: y + dy + 16 }, { x: x + dx - 9 + s, y: y + dy + 16 }], true); g.fillStyle(m, 1); g.fillCircle(x + dx, y + dy + 7, 3.6); g.fillStyle(0xb09878, 1); g.fillRect(x + dx - 6, y + dy + 12, 12, 1.5); g.fillStyle(0xd03a3a, 1); g.fillCircle(x + dx, y + dy + 1, 2); });
  if (near) { g.lineStyle(2, 0xffffff, 0.5); g.strokeRoundedRect(x - 45, y - 71, 90, 54, 4); }
  if (free) { const k = Math.sin(t * 3) * 2; g.fillStyle(INK, 1); g.fillTriangle(x - 9, y - 106 + k, x + 9, y - 106 + k, x, y - 92 + k); g.fillStyle(0xffd24a, 1); g.fillTriangle(x - 6, y - 104.5 + k, x + 6, y - 104.5 + k, x, y - 95 + k); }
}

/** The way into a mine, built of whatever that mine is. */
export function drawMineMouth(g: G, x: number, y: number, m: MineDef, t: number, near: boolean): void {
  const L = m.look, r1 = L.rock, dark = mixC(L.dark, 0x000000, 0.45), seed = m.id.length * 7 + m.id.charCodeAt(0);
  g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + 8, 150, 32);
  // A hill of the mine's own rock.
  const hill: [number, number, number][] = [[-56, -10, 23], [56, -10, 24], [-46, -40, 25], [47, -42, 24], [-22, -66, 25], [24, -68, 26], [0, -76, 24]];
  hill.forEach(([dx, dy, r], i) => { const n = 7, pts = Array.from({ length: n }, (_, k) => { const a = k / n * 6.283 + i, q = r * (0.82 + ((seed * (i + 3) * (k + 2)) % 10) / 34); return { x: x + dx + Math.cos(a) * q, y: y + dy + Math.sin(a) * q * 0.94 }; }); g.fillStyle(INK, 1); g.fillPoints(pts.map((p) => ({ x: x + dx + (p.x - x - dx) * 1.12, y: y + dy + (p.y - y - dy) * 1.12 })), true); g.fillStyle(dim(r1, 0.14 * (i % 3)), 1); g.fillPoints(pts, true); g.fillStyle(lit(r1, 0.28), 0.75); g.fillPoints(pts.map((p) => ({ x: x + dx - r * 0.2 + (p.x - x - dx) * 0.5, y: y + dy - r * 0.28 + (p.y - y - dy) * 0.42 })), true); });
  // Ore showing, so you know what is down there.
  m.ores.slice(0, 4).forEach(([id], i) => drawMat(g, id, x + [-58, 58, -34, 38][i], y + [-26, -28, -58, -62][i], 9, t));
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 35, y - 56, 70, 66, 22); g.fillStyle(dark, 1); g.fillRoundedRect(x - 31, y - 52, 62, 62, 20); g.fillStyle(L.glow, 0.16 + Math.sin(t * 2.4) * 0.05); g.fillEllipse(x, y - 2, 46, 24); g.fillStyle(L.glow, 0.14); g.fillEllipse(x, y - 18, 30, 44);
  // The frame: timber, or whatever is to hand.
  const post = ({ bones: 0xe8dcc0, crystal: 0xb07aff, prism: 0xd0b0ff, pipes: 0xc8a050, gears: 0xc8963a, vault: 0xd8b04a, court: 0xe8e0c8, brick: 0xa85a44, factory: 0x8a9494, chapel: 0xc8a050 } as Record<string, number>)[L.style] ?? 0x9a6a3c;
  for (const s of [-1, 1]) plank(g, x + s * 35 - 6, y - 54, 12, 62, post); plank(g, x - 50, y - 66, 100, 14, lit(post, 0.1)); for (const s of [-1, 1]) { g.fillStyle(INK, 1); g.fillCircle(x + s * 35, y - 59, 4); g.fillStyle(0xd0d4dc, 1); g.fillCircle(x + s * 35, y - 59, 2.4); }
  // Rails out of the dark, and a lamp on the post.
  g.lineStyle(3.5, INK, 1); g.lineBetween(x - 12, y - 10, x - 20, y + 22); g.lineBetween(x + 12, y - 10, x + 20, y + 22); for (let i = 0; i < 4; i++) { g.lineStyle(4.5, 0x6a4628, 1); g.lineBetween(x - 19 - i * 1.5, y - 4 + i * 8, x + 19 + i * 1.5, y - 4 + i * 8); } g.lineStyle(2.4, 0xa8b0bc, 1); g.lineBetween(x - 12, y - 10, x - 20, y + 22); g.lineBetween(x + 12, y - 10, x + 20, y + 22);
  const lx = x - 46, ly = y - 38, f = 0.2 + Math.sin(t * 7) * 0.05; g.fillStyle(L.light, f); g.fillCircle(lx, ly, 22); g.fillStyle(INK, 1); g.fillRect(lx - 6, ly - 9, 12, 17); g.fillStyle(0xffe08a, 1); g.fillRect(lx - 4, ly - 6, 8, 11); g.lineStyle(2, INK, 1); g.lineBetween(lx, ly - 9, lx, y - 52);
  if (m.home === 'kegs') { drawKeg(g, x + 66, y + 2, 13); drawKeg(g, x + 84, y + 8, 11); }
  if (near) { g.lineStyle(3, L.glow, 0.55 + Math.sin(t * 5) * 0.2); g.strokeRoundedRect(x - 33, y - 54, 66, 66, 21); }
}
