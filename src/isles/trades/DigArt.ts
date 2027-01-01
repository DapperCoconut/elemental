import type Phaser from 'phaser';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../elements/kits/ElementVisuals';
import { dim, lit, mixC } from '../art/IsleArt';
import { at, CELL, type Cell, COLS, type Floor, mid, ROWS } from './DigGen';
import type { DigSite } from './DigSites';
import { getGood } from './Goods';
import { drawKeg } from './TradeArt';

/** The inside of a mine. */
type G = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;
const rnd = (a: number, b: number): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export function drawTiles(g: G, site: DigSite, f: Floor, x0: number, y0: number, x1: number, y1: number): void {
  const open = (x: number, y: number): boolean => f.cells[at(x, y)]?.k === 'floor';
  for (let cy = Math.max(0, y0); cy <= Math.min(ROWS - 1, y1); cy++) for (let cx = Math.max(0, x0); cx <= Math.min(COLS - 1, x1); cx++) {
    const c = f.cells[at(cx, cy)], x = cx * CELL, y = cy * CELL, n = cy * COLS + cx;
    if (c.k === 'floor') {
      g.fillStyle(mixC(site.floor, 0x000000, rnd(n, 1) * 0.12), 1); g.fillRect(x, y, CELL, CELL);
      for (let i = 0; i < 4; i++) { g.fillStyle(i % 2 ? lit(site.floor, 0.1) : dim(site.floor, 0.3), 0.8); g.fillEllipse(x + 5 + rnd(n, i) * 38, y + 6 + rnd(n, i + 9) * 36, 3 + rnd(n, i + 3) * 8, 2 + rnd(n, i + 5) * 4); }
      // The shade of whatever still stands above it.
      if (!open(cx, cy - 1)) { g.fillStyle(0x000000, 0.35); g.fillRect(x, y, CELL, 11); g.fillStyle(0x000000, 0.18); g.fillRect(x, y + 11, CELL, 8); }
      continue;
    }
    tile(g, site, c, x, y, n, open(cx, cy + 1), open(cx, cy - 1), open(cx - 1, cy), open(cx + 1, cy));
  }
}

function tile(g: G, site: DigSite, c: Cell, x: number, y: number, n: number, below: boolean, above: boolean, left: boolean, right: boolean): void {
  const base = c.k === 'wall' ? dim(site.hard, 0.45) : c.k === 'hard' ? site.hard : c.k === 'seam' ? mixC(site.wall, 0x14100e, 0.55) : site.wall, col = mixC(base, rnd(n, 2) > 0.5 ? 0xffffff : 0x000000, rnd(n, 3) * 0.07), face = below ? 13 : 0;
  g.fillStyle(col, 1); g.fillRect(x, y, CELL, CELL);
  // Broken faces: lumps of stone, lighter to the top left.
  for (let i = 0; i < 4; i++) { const px = x + 7 + rnd(n, i + 20) * 34, py = y + 7 + rnd(n, i + 30) * (32 - face), r = 5 + rnd(n, i + 40) * 8; g.fillStyle(dim(col, 0.28), 0.8); g.fillEllipse(px + 1.5, py + 2, r * 2, r * 1.5); g.fillStyle(lit(col, 0.05 + rnd(n, i + 50) * 0.12), 1); g.fillEllipse(px, py, r * 1.8, r * 1.25); }
  if (c.k === 'hard') { g.lineStyle(2, lit(col, 0.3), 0.55); g.lineBetween(x + 6, y + 12, x + 24, y + 7); g.lineBetween(x + 24, y + 7, x + 40, y + 16); g.lineBetween(x + 10, y + 32, x + 30, y + 27); g.fillStyle(0xffffff, 0.35); g.fillCircle(x + 24, y + 7, 1.8); g.fillCircle(x + 30, y + 27, 1.6); }
  if (c.k === 'wall') { g.lineStyle(3, dim(col, 0.4), 0.8); g.lineBetween(x, y + 16, x + CELL, y + 16); g.lineBetween(x + 24, y, x + 24, y + 16); g.lineBetween(x + 12, y + 16, x + 12, y + CELL); }
  if (c.k === 'seam') for (let i = 0; i < 12; i++) { g.fillStyle(i % 4 ? 0x0c0a0a : 0x5a565a, 1); g.fillCircle(x + 5 + rnd(n, i + 60) * 38, y + 5 + rnd(n, i + 80) * 34, 2 + rnd(n, i) * 3); }
  if (c.ore) {
    const o = getGood(c.ore)!;
    for (let i = 0; i < 4; i++) { const px = x + 11 + (i % 2) * 24 + rnd(n, i + 5) * 6 - 3, py = y + 11 + (i > 1 ? 19 : 0) + rnd(n, i + 6) * 5 - 2, r = 6 + rnd(n, i + 7) * 3; g.fillStyle(0x0e0a0a, 0.75); g.fillCircle(px + 1, py + 1.5, r + 1.6); g.fillStyle(dim(o.color, 0.35), 1); g.fillTriangle(px - r, py + r * 0.5, px, py - r, px + r, py + r * 0.4); g.fillTriangle(px - r, py + r * 0.5, px + r, py + r * 0.4, px, py + r); g.fillStyle(lit(o.color, 0.25), 1); g.fillTriangle(px - r * 0.8, py + r * 0.3, px, py - r * 0.9, px + r * 0.1, py + r * 0.4); g.fillStyle(0xffffff, 0.75); g.fillCircle(px - r * 0.2, py - r * 0.3, 1.5); }
  }
  if (c.hides === 'keg') drawKeg(g, x + 24, y + 26, 10, 0, false);
  if (c.hides === 'gas') { g.fillStyle(0xb8d84a, 0.3); for (let i = 0; i < 3; i++) g.fillCircle(x + 14 + i * 10, y + 16 + (i % 2) * 10, 5); }
  const worn = 1 - c.hp / c.max;
  if (worn > 0 && c.k !== 'wall') { g.lineStyle(2, 0x0c0808, 0.9); for (let i = 0; i < Math.ceil(worn * 5); i++) { let px = x + 24, py = y + 22; const a = i * 1.26 + rnd(n, 4) * 6; for (let k = 0; k < 3; k++) { const qx = px + Math.cos(a + (rnd(n, i * 3 + k) - 0.5)) * 8, qy = py + Math.sin(a + (rnd(n, i * 5 + k) - 0.5)) * 7; g.lineBetween(px, py, qx, qy); px = qx; py = qy; } } }
  // Where it stops: a cut face below, and a lit lip on the other sides.
  if (below) { g.fillStyle(dim(col, 0.5), 1); g.fillRect(x, y + CELL - 13, CELL, 13); g.fillStyle(dim(col, 0.32), 1); for (let i = 0; i < 4; i++) g.fillRect(x + 2 + i * 12, y + CELL - 12, 9, 9 - rnd(n, i + 70) * 4); g.fillStyle(lit(col, 0.28), 1); g.fillRect(x, y + CELL - 15, CELL, 2.5); }
  if (above) { g.fillStyle(lit(col, 0.32), 1); g.fillRect(x, y, CELL, 3); }
  if (left) { g.fillStyle(lit(col, 0.2), 1); g.fillRect(x, y, 3, CELL - face); }
  if (right) { g.fillStyle(dim(col, 0.4), 1); g.fillRect(x + CELL - 3, y, 3, CELL - face); }
}

export function drawLift(g: G, x: number, y: number, t: number, near: boolean): void {
  g.fillStyle(0x0a0808, 0.7); g.fillRect(x - 21, y - 20, 42, 40); g.fillStyle(0x6a4626, 1); for (let i = 0; i < 4; i++) g.fillRect(x - 19, y - 17 + i * 9, 38, 7);
  for (const s of [-1, 1]) { g.lineStyle(4, 0x2a2420, 1); g.lineBetween(x + s * 20, y + 18, x + s * 20, y - 44); g.lineStyle(2, 0xb08a4a, 1); g.lineBetween(x + s * 20, y + 18, x + s * 20, y - 44); }
  g.fillStyle(0x3a2c20, 1); g.fillRect(x - 24, y - 50, 48, 8); g.lineStyle(2, 0x9aa2ac, 1); g.lineBetween(x, y - 50, x, y - 96); g.fillStyle(0xffe08a, 0.2 + Math.sin(t * 5) * 0.04); g.fillCircle(x, y - 34, 16); g.fillStyle(0xffe08a, 1); g.fillCircle(x, y - 34, 4);
  if (near) { g.lineStyle(2, 0xffe2b0, 0.9); g.strokeRect(x - 23, y - 22, 46, 44); }
}

export function drawLadder(g: G, x: number, y: number, guarded: boolean, t: number, near: boolean): void {
  g.fillStyle(0x000000, 1); g.fillEllipse(x, y + 2, 44, 36); g.fillStyle(guarded ? 0xff3a1a : 0x3a6a8a, guarded ? 0.3 + Math.sin(t * 3) * 0.12 : 0.18); g.fillEllipse(x, y + 5, 34, 26);
  for (const s of [-1, 1]) { g.lineStyle(5, 0x2a180c, 1); g.lineBetween(x + s * 9, y - 22, x + s * 8, y + 14); g.lineStyle(2.6, 0xc89a5a, 1); g.lineBetween(x + s * 9, y - 22, x + s * 8, y + 14); }
  for (let i = 0; i < 5; i++) { g.lineStyle(4, 0x2a180c, 1); g.lineBetween(x - 10, y - 17 + i * 7, x + 10, y - 17 + i * 7); g.lineStyle(2, 0xd8aa6a, 1); g.lineBetween(x - 10, y - 18 + i * 7, x + 10, y - 18 + i * 7); }
  if (guarded) for (const s of [-1, 1]) { const b = Math.sin(t * 1.7) > 0.96 ? 0.15 : 1; g.fillStyle(0xffd27a, 1); g.fillEllipse(x + s * 6, y + 10, 5, 5 * b); }
  if (near) { g.lineStyle(2, 0xffe2b0, 0.9); g.strokeEllipse(x, y + 1, 52, 44); }
}

/** A soot crawler (six ball feet, a rocky back), or a lamp moth. */
export function drawCrawler(g: G, x: number, y: number, a: number, t: number, moth: boolean, hurt: boolean, stunned: boolean, hp: number): void {
  const r = moth ? 11 : 14, body = hurt ? 0xffffff : moth ? 0x8a7ab8 : 0x5a4a52;
  g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + (moth ? 20 : 12), r * 2, r * 0.6);
  if (moth) {
    const w = Math.sin(t * 22) * 0.5 + 0.7;
    for (const s of [-1, 1]) { g.fillStyle(0x3a2e5a, 1); g.fillEllipse(x + s * r * 1.15, y - 5, r * 1.9 * w, r * 1.7); g.fillStyle(0xb8a8e8, 1); g.fillEllipse(x + s * r * 1.15, y - 5, r * 1.5 * w, r * 1.3); g.fillStyle(0xffd27a, 1); g.fillCircle(x + s * r * 1.2, y - 6, r * 0.28 * w); g.fillStyle(0x8a7ab8, 1); g.fillEllipse(x + s * r * 0.95, y + 5, r * 1.1 * w, r); }
    for (const s of [-1, 1]) { g.lineStyle(2, 0x3a2e5a, 1); g.lineBetween(x + s * 3, y - r, x + s * 8, y - r - 8); drawCritterBall(g, x + s * 8, y - r - 9, 2.6, 0xffd27a, 1); }
  } else for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1, q = a + s * (0.7 + (i % 3) * 0.62), w = Math.sin(t * 15 + i * 2.1) * 2; drawCritterBall(g, x + Math.cos(q) * (r + 2) + w, y + Math.sin(q) * (r * 0.8) + 4, 4, 0x2c2228, 1); }
  drawCritterOrb(g, x, y, r, body, 1);
  if (!moth) { const bx = x - Math.cos(a) * r * 0.35, by = y - Math.sin(a) * r * 0.3; for (const [dx, dy, s] of [[-5, -3, 6], [4, -5, 5], [1, 3, 5]]) { g.fillStyle(0x241a20, 1); g.fillCircle(bx + dx, by + dy, s); g.fillStyle(0x8a7880, 1); g.fillEllipse(bx + dx - 1, by + dy - 1.5, s * 1.3, s); } g.fillStyle(0xff7a2a, 0.8); g.fillCircle(bx, by - 1, 1.8); }
  drawCritterEyes(g, x, y, r, a, 1, moth ? {} : { brow: 0.6 }); drawCritterGlint(g, x, y, r, 1);
  if (stunned) for (let i = 0; i < 3; i++) { const q = t * 6 + i * 2.1; g.fillStyle(0xffe08a, 1); g.fillCircle(x + Math.cos(q) * 13, y - r - 7 + Math.sin(q) * 4, 2.4); }
  if (hp < 1) { g.fillStyle(0x000000, 0.7); g.fillRect(x - 13, y - r - 11, 26, 4); g.fillStyle(0xff6a5a, 1); g.fillRect(x - 12, y - r - 10, 24 * hp, 2); }
}

/** In the hand: a steam drill, or a pick `swing` of the way through its arc. */
export function drawHandTool(g: G, x: number, y: number, a: number, steam: boolean, swing: number, heat: number, t: number): void {
  const ca = Math.cos(a), sa = Math.sin(a), p = (f: number, s: number): { x: number; y: number } => ({ x: x + ca * f - sa * s, y: y + sa * f + ca * s });
  if (steam) {
    const j = heat > 0 ? Math.sin(t * 90) * (1 + heat * 1.6) : 0, c = mixC(0x5a6068, 0xff5a2a, Math.max(0, heat - 0.4) * 1.4);
    g.fillStyle(0x1a1412, 1); g.fillPoints([p(6 + j, -9), p(30 + j, -9), p(30 + j, 9), p(6 + j, 9)], true); g.fillStyle(c, 1); g.fillPoints([p(8 + j, -7), p(29 + j, -7), p(29 + j, 7), p(8 + j, 7)], true);
    g.fillStyle(0xd8a83a, 1); for (const f of [12, 23]) g.fillPoints([p(f + j, -8), p(f + 4 + j, -8), p(f + 4 + j, 8), p(f + j, 8)], true);
    g.fillStyle(0x1a1412, 1); g.fillPoints([p(30 + j, -8), p(52 + j, 0), p(30 + j, 8)], true); g.fillStyle(0xc8d0d8, 1); g.fillPoints([p(31 + j, -6), p(49 + j, 0), p(31 + j, 6)], true);
    g.lineStyle(2, 0x4a5058, 1); for (let i = 0; i < 3; i++) { const f = 33 + ((i * 5 + t * (heat > 0 ? 60 : 0)) % 14), w = 6 * (1 - (f - 31) / 19), u = p(f + j, -w), v = p(f + 3 + j, w); g.lineBetween(u.x, u.y, v.x, v.y); }
    const h = p(4, 0); drawCritterBall(g, h.x, h.y, 5, 0xe8c8a0, 1);
    return;
  }
  const q = a + 1.15 - swing * 2.1, hx = x + Math.cos(q) * 34, hy = y + Math.sin(q) * 34, nx = -Math.sin(q), ny = Math.cos(q);
  g.lineStyle(7, 0x1a100a, 1); g.lineBetween(x + ca * 7, y + sa * 7, hx, hy); g.lineStyle(4, 0xa8743c, 1); g.lineBetween(x + ca * 7, y + sa * 7, hx, hy);
  g.lineStyle(9, 0x141418, 1); g.lineBetween(hx - nx * 15 - Math.cos(q) * 4, hy - ny * 15 - Math.sin(q) * 4, hx, hy); g.lineBetween(hx, hy, hx + nx * 15 - Math.cos(q) * 4, hy + ny * 15 - Math.sin(q) * 4);
  g.lineStyle(5, 0xb8c4d0, 1); g.lineBetween(hx - nx * 14 - Math.cos(q) * 4, hy - ny * 14 - Math.sin(q) * 4, hx, hy); g.lineBetween(hx, hy, hx + nx * 14 - Math.cos(q) * 4, hy + ny * 14 - Math.sin(q) * 4);
  drawCritterBall(g, x + ca * 8, y + sa * 8, 5, 0xe8c8a0, 1);
}

export function drawHeart(g: G, x: number, y: number, r: number, full: boolean): void {
  for (const [s, c] of [[1.25, 0x1a0608], [1, full ? 0xe8304a : 0x4a3036]]) { const q = r * s; g.fillStyle(c, 1); g.fillCircle(x - q * 0.45, y - q * 0.25, q * 0.55); g.fillCircle(x + q * 0.45, y - q * 0.25, q * 0.55); g.fillTriangle(x - q * 0.95, y, x + q * 0.95, y, x, y + q * 0.95); }
  if (full) { g.fillStyle(0xffffff, 0.75); g.fillCircle(x - r * 0.5, y - r * 0.4, r * 0.2); }
}

/** Pressure on a brass dial: grey is slow, green cuts, red cuts faster and then bursts. */
export function drawGauge(g: G, x: number, y: number, r: number, v: number, t: number): void {
  const a = (k: number): number => Math.PI * (0.8 + k * 1.4);
  g.fillStyle(0x120c08, 1); g.fillCircle(x, y, r * 1.14); g.fillStyle(0xc8983a, 1); g.fillCircle(x, y, r * 1.06); g.fillStyle(0xf0e6cc, 1); g.fillCircle(x, y, r * 0.92);
  for (const [k0, k1, c] of [[0, 0.45, 0xa89a88], [0.45, 0.8, 0x3ab85a], [0.8, 1, 0xe02a1a]]) { g.lineStyle(r * 0.2, c, 1); g.beginPath(); g.arc(x, y, r * 0.72, a(k0), a(k1)); g.strokePath(); }
  const q = a(v) + (v > 0.8 ? Math.sin(t * 70) * 0.06 : 0); g.lineStyle(r * 0.1, 0x1a1210, 1); g.lineBetween(x, y, x + Math.cos(q) * r * 0.76, y + Math.sin(q) * r * 0.76); g.fillStyle(0x1a1210, 1); g.fillCircle(x, y, r * 0.14);
  if (v > 0.8) { g.lineStyle(3, 0xff4a2a, 0.5 + Math.sin(t * 20) * 0.5); g.strokeCircle(x, y, r * 1.24); }
}
export const steamPuff = (g: G, x: number, y: number, r: number, a: number): void => { for (let i = 0; i < 5; i++) { g.fillStyle(i % 2 ? 0xffffff : 0xd0dce4, a * 0.5); g.fillCircle(x + Math.cos(i * TAU / 5) * r * 0.4, y + Math.sin(i * TAU / 5) * r * 0.3, r * 0.6); } };
export { mid };
