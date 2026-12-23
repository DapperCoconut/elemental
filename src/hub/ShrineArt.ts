import type Phaser from 'phaser';
import { findElementDef } from '../data/ElementRoster';
import { mix } from '../ui';
import { drawElementShard, SHARD_ELEMENTS } from './HubGoods';
import { SHRINE } from './HubMap';

/** The shrine at the market's west end: five standing stones, one to each element the mine gives up, round a basin. */

type G = Phaser.GameObjects.Graphics;
const STONE = 0x6a6384;
const colorOf = (el: string): number => findElementDef(el)?.color ?? 0xffffff;

/** The foot of each stone, back row to front. */
const STONES = [[-88, -14], [-50, -46], [0, -58], [50, -46], [88, -14]] as const;
const BASIN = { x: SHRINE.x, y: SHRINE.y - 22 };
export const RITUAL_MS = 3600;

export function drawShrineGround(g: G): void {
  const { x, y } = SHRINE;
  g.fillStyle(0x16261f, 0.5); g.fillEllipse(x, y - 14, 272, 136);
  for (const [w, h, c] of [[256, 124, 0x3a3550], [240, 112, 0x575070], [196, 88, 0x474060], [184, 80, 0x5f5879]] as const) { g.fillStyle(c, 1); g.fillEllipse(x, y - 18, w, h, 48); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.lineStyle(1.5, 0x353050, 0.8); g.lineBetween(x + Math.cos(a) * 98, y - 18 + Math.sin(a) * 44, x + Math.cos(a) * 119, y - 18 + Math.sin(a) * 55); }
  // Channels cut from every stone to the basin.
  STONES.forEach(([dx, dy], i) => { g.lineStyle(5, 0x2c2742, 1); g.lineBetween(x + dx, y + dy + 4, BASIN.x, BASIN.y); g.lineStyle(2, colorOf(SHARD_ELEMENTS[i]), 0.6); g.lineBetween(x + dx, y + dy + 4, BASIN.x, BASIN.y); });
}

export function drawShrine(g: G): void {
  const { x, y } = SHRINE;
  STONES.forEach(([dx, dy], i) => {
    const px = x + dx, py = y + dy, c = colorOf(SHARD_ELEMENTS[i]), h = i === 2 ? 98 : i % 4 ? 84 : 70, w = 15, lean = dx * 0.05;
    const P = (ax: number, ay: number): Phaser.Math.Vector2 => ({ x: px + ax, y: py + ay }) as Phaser.Math.Vector2;
    g.fillStyle(0x000000, 0.3); g.fillEllipse(px, py + 2, 44, 13);
    g.fillStyle(mix(STONE, 0x0c0a18, 0.5), 1); g.fillPoints([P(-w - 3, 2), P(-w + lean, -h * 0.86), P(lean, -h - 3), P(w + 2 + lean, -h * 0.78), P(w + 4, 2)], true, true);
    g.fillStyle(STONE, 1); g.fillPoints([P(-w, 0), P(-w + 2 + lean, -h * 0.84), P(lean, -h + 1), P(w - 1 + lean, -h * 0.76), P(w, 0)], true, true);
    g.fillStyle(mix(STONE, 0xffffff, 0.2), 1); g.fillPoints([P(-w, 0), P(-w + 2 + lean, -h * 0.84), P(lean, -h + 1), P(-w * 0.3 + lean, -h * 0.76), P(-w * 0.4, 0)], true, true);
    g.fillStyle(0x3f8a55, 0.7); g.fillEllipse(px - 7, py - 1, 16, 6);
    g.fillStyle(0x1c172c, 1); g.fillCircle(px + lean * 0.6, py - h * 0.55, 10.5); drawElementShard(g, px + lean * 0.6, py - h * 0.55, 8.5, c);
  });
  const { x: bx, y: by } = BASIN;
  g.fillStyle(0x000000, 0.3); g.fillEllipse(bx, by + 17, 66, 16);
  g.fillStyle(mix(STONE, 0, 0.3), 1); g.fillRect(bx - 11, by - 8, 22, 24); g.fillStyle(STONE, 1); g.fillRect(bx - 11, by - 8, 11, 24); g.fillEllipse(bx, by + 15, 40, 12);
  g.fillStyle(mix(STONE, 0, 0.35), 1); g.fillEllipse(bx, by - 8, 60, 24); g.fillStyle(mix(STONE, 0xffffff, 0.22), 1); g.fillEllipse(bx, by - 12, 60, 22); g.fillStyle(0x1b1430, 1); g.fillEllipse(bx, by - 12, 48, 16); g.fillStyle(0x8f7bff, 0.8); g.fillEllipse(bx, by - 11, 40, 12);
}

/** The shrine's own light, and the ritual when one is under way (`t` ms in, or -1). */
export function animateShrine(g: G, time: number, element: string | null, t: number): void {
  const { x, y } = SHRINE, { x: bx, y: by } = BASIN, s = time / 1000;
  for (let i = 0; i < 7; i++) { const k = (s * 0.35 + i / 7) % 1; g.fillStyle(0xc9bcff, (1 - k) * 0.7); g.fillCircle(bx + Math.sin(i * 2.4 + s) * 17, by - 14 - k * 46, 1.8); }
  if (!element || t < 0) return;
  const c = colorOf(element), end = RITUAL_MS;
  // The stones wake one by one and pour into the basin.
  STONES.forEach(([dx, dy], i) => {
    const k = Math.min(1, Math.max(0, (t - i * 230) / 420));
    if (k <= 0 || t > end - 300) return;
    const sc = SHARD_ELEMENTS[i] === element ? c : mix(colorOf(SHARD_ELEMENTS[i]), 0xffffff, 0.3), py = y + dy - 46;
    g.fillStyle(sc, 0.3 * k); g.fillCircle(x + dx, py, 24 + Math.sin(s * 14 + i) * 3);
    g.lineStyle(7, sc, 0.25 * k); g.lineBetween(x + dx, py, x + dx + (bx - x - dx) * k, py + (by - 60 - py) * k); g.lineStyle(2.5, 0xffffff, 0.85 * k); g.lineBetween(x + dx, py, x + dx + (bx - x - dx) * k, py + (by - 60 - py) * k);
  });
  const rise = Math.min(1, t / 900), burst = t - (end - 900), sy = by - 16 - rise * 44;
  if (burst < 0) {
    const swell = 1 + Math.max(0, (t - 1500) / 1200) * 0.7, j = t > 1700 ? Math.sin(s * 60) * 2.4 : 0;
    for (let k = 3; k > 0; k--) { g.fillStyle(c, 0.12); g.fillCircle(bx, sy, (15 + k * 11) * swell); }
    drawElementShard(g, bx + j, sy, 19 * swell, c);
    for (let i = 0; i < 10; i++) { const a = i * 0.628 + s * 4, d = 62 * (1 - ((s * 0.9 + i * 0.17) % 1)); g.fillStyle(mix(c, 0xffffff, 0.5), 0.9); g.fillCircle(bx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.7, 2.6); }
    return;
  }
  const q = burst / 900, w = 34 * (1 - q * 0.7);
  g.fillStyle(c, 0.3 * (1 - q)); g.fillRect(bx - w, sy - 460, w * 2, 480); g.fillStyle(0xffffff, 0.75 * (1 - q)); g.fillRect(bx - w * 0.35, sy - 460, w * 0.7, 480);
  for (let i = 0; i < 2; i++) { const r = (q * (1 + i * 0.4)) * 190; g.lineStyle(7 * (1 - q) + 0.5, i ? 0xffffff : c, 1 - q); g.strokeEllipse(bx, by, r * 2, r); }
  for (let i = 0; i < 22; i++) { const a = i * 0.2856, d = q * (90 + (i % 5) * 30); g.fillStyle(i % 3 ? c : 0xffffff, 1 - q); const px = bx + Math.cos(a) * d, py = sy + Math.sin(a) * d * 0.8 + q * q * 50; g.fillTriangle(px - 4, py + 4, px + 4, py + 3, px + 1, py - 6); }
}
