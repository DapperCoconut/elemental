import Phaser from 'phaser';
import { FONT_DISPLAY } from '../../ui';
import { mulberry } from '../art/IsleArt';
import type { IsleDef } from '../IslesTypes';
import { drawToken } from '../trades/TradeArt';
import type { Sin } from './Runes';

/** What the open sea is drawn with: the isles from above, what floats, and the rune stones. */

type G = Phaser.GameObjects.Graphics;
export const ISLE_R = 250;
/** `find`: something by itself on the water, drawn as what it is. */
export type Kind = 'rock' | 'reef' | 'mine' | 'crate' | 'barrel' | 'find';
export interface Thing { kind: Kind; x: number; y: number; r: number; hp: number; seed: number; gone?: boolean; tokens?: string[]; /** Sinks after this moment. */ until?: number }

/** An isle from above, drawn once: shoals, a beach, the land in its own colour, a peak, and a jetty. */
export function drawIsle(s: Phaser.Scene, d: IsleDef, x: number, y: number): void {
  const g = s.add.graphics().setDepth(-50), r = mulberry(d.id.length * 977 + d.color), f = Array.from({ length: 7 }, () => r() * Math.PI * 2);
  const blob = (R: number, ox = 0, oy = 0): Phaser.Geom.Point[] => Array.from({ length: 60 }, (_, i) => { const a = i / 60 * Math.PI * 2, q = R * (1 + 0.07 * Math.sin(a * 3 + f[0]) + 0.05 * Math.sin(a * 5 + f[1]) + 0.03 * Math.sin(a * 9 + f[2])); return new Phaser.Geom.Point(x + ox + Math.cos(a) * q, y + oy + Math.sin(a) * q); });
  const col = Phaser.Display.Color.ValueToColor(d.color), dk = (n: number): number => col.clone().darken(n).color, lt = (n: number): number => col.clone().lighten(n).color;
  for (const [R, c, a] of [[1.28, 0x7ad8e8, 0.12], [1.14, 0xa8f0f0, 0.2], [1.02, 0xffffff, 0.45], [0.98, d.pinnacle ? 0x2a2438 : 0xe8d4a0, 1], [0.86, dk(35), 1], [0.8, dk(18), 1]] as const) { g.fillStyle(c, a); g.fillPoints(blob(ISLE_R * R), true); }
  for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, q = Math.sqrt(r()) * ISLE_R * 0.72, s = 7 + r() * 13, px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; g.fillStyle(0x000000, 0.18); g.fillEllipse(px + 4, py + s * 0.8, s * 2, s); g.fillStyle(r() > 0.5 ? dk(28) : lt(8), 1); g.fillCircle(px, py, s); g.fillStyle(lt(24), 0.5); g.fillCircle(px - s * 0.3, py - s * 0.35, s * 0.4); }
  const ph = d.pinnacle ? 210 : 104, pw = d.pinnacle ? 46 : 84;
  g.fillStyle(0x000000, 0.25); g.fillEllipse(x + 22, y + 34, pw * 2.4, 52);
  g.fillStyle(dk(40), 1); g.fillTriangle(x - pw, y + 30, x + pw, y + 30, x, y - ph); g.fillStyle(dk(10), 1); g.fillTriangle(x - pw, y + 30, x + pw * 0.12, y + 30, x, y - ph); g.fillStyle(d.pinnacle ? 0xc9b0ff : 0xffffff, 0.9); g.fillTriangle(x - pw * 0.24, y - ph * 0.68, x + pw * 0.24, y - ph * 0.68, x, y - ph);
  const jx = x, jy = y + ISLE_R * 0.9;
  g.fillStyle(0x4a3018, 1); g.fillRect(jx - 13, jy, 26, 64); g.fillRect(jx - 40, jy + 52, 80, 16); for (let i = 0; i < 6; i++) { g.lineStyle(1.5, 0x8a6238, 1); g.lineBetween(jx - 13, jy + 5 + i * 9, jx + 13, jy + 5 + i * 9); }
  s.add.text(x, y + ISLE_R * 0.56, d.name, { fontFamily: FONT_DISPLAY, fontSize: '24px', color: '#ffffff', stroke: '#000', strokeThickness: 6 }).setOrigin(0.5).setDepth(5);

}

export function drawThing(g: G, h: Thing, t: number): void {
  const bob = Math.sin(t * 2 + h.seed) * 2, { x, r } = h, y = h.y + (h.kind === 'rock' || h.kind === 'reef' ? 0 : bob);
  g.fillStyle(0xffffff, 0.22); g.fillEllipse(x, y + r * 0.5, r * 2.7 + bob * 2, r * 1.5);
  if (h.kind === 'rock' || h.kind === 'reef') {
    const n = h.kind === 'reef' ? 4 : 1;
    for (let i = 0; i < n; i++) {
      const a = i * 1.7 + h.seed, px = x + (n > 1 ? Math.cos(a) * r * 0.5 : 0), py = y + (n > 1 ? Math.sin(a) * r * 0.35 : 0), q = n > 1 ? r * 0.55 : r;
      const pts = (k: number, oy = 0): Phaser.Geom.Point[] => Array.from({ length: 8 }, (_, j) => { const b = j / 8 * Math.PI * 2, w = q * k * (0.82 + 0.26 * Math.abs(Math.sin(h.seed + j * 2.3 + i))); return new Phaser.Geom.Point(px + Math.cos(b) * w, py + oy + Math.sin(b) * w * 0.85); });
      g.fillStyle(0x20242c, 1); g.fillPoints(pts(1.1, 3), true); g.fillStyle(n > 1 ? 0x6a5a5e : 0x5a626e, 1); g.fillPoints(pts(1), true); g.fillStyle(n > 1 ? 0xb88a8a : 0x8e98a6, 1); g.fillPoints(pts(0.6, -q * 0.22), true); g.fillStyle(0xffffff, 0.25); g.fillEllipse(px - q * 0.2, py - q * 0.42, q * 0.5, q * 0.2);
    }
  } else if (h.kind === 'mine') {
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + h.seed; g.lineStyle(4, 0x2a2a32, 1); g.lineBetween(x, y, x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4); g.fillStyle(0x8a8a96, 1); g.fillCircle(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4, 2.4); }
    g.fillStyle(0x17171d, 1); g.fillCircle(x, y, r + 1.5); g.fillStyle(0x3c3c48, 1); g.fillCircle(x, y, r); g.fillStyle(0xff3a2a, 0.55 + 0.45 * Math.sin(t * 6 + h.seed)); g.fillCircle(x, y, 4.5); g.fillStyle(0xffffff, 0.35); g.fillCircle(x - 4, y - 5, 3);
  } else if (h.kind === 'find') {
    drawToken(g, h.tokens?.[0] ?? 'good:sea1:1', x, y, 12); g.lineStyle(2, 0xffffff, 0.5 + 0.4 * Math.sin(t * 5 + h.seed)); g.strokeCircle(x, y, 17 + bob);
  } else if (h.kind === 'crate') {
    g.fillStyle(0x3a2410, 1); g.fillRect(x - r, y - r, r * 2, r * 2); g.fillStyle(0xa8743a, 1); g.fillRect(x - r + 2, y - r + 2, r * 2 - 4, r * 2 - 4); g.lineStyle(3, 0x6a4420, 1); g.lineBetween(x - r + 3, y - r + 3, x + r - 3, y + r - 3); g.strokeRect(x - r + 3, y - r + 3, r * 2 - 6, r * 2 - 6); g.fillStyle(0xffd24a, 1); g.fillCircle(x, y, 4); g.fillStyle(0xfff4b0, 1); g.fillCircle(x - 1, y - 1, 1.6);
  } else {
    g.fillStyle(0x2a180a, 1); g.fillCircle(x, y, r + 1.5); g.fillStyle(0x8a5a2e, 1); g.fillCircle(x, y, r); g.lineStyle(2.5, 0x9aa0aa, 1); g.strokeCircle(x, y, r * 0.75); g.lineStyle(3.5, 0x9dffb0, 1); g.lineBetween(x - 4, y, x + 4, y); g.lineBetween(x, y - 4, x, y + 4);
  }
}

/** Two or three strokes for each sin, in a square from −1 to 1. */
const GLYPHS: Record<Sin['id'], [number, number][][]> = {
  wrath: [[[-0.7, 0.8], [0, -0.9], [0.7, 0.8]], [[-0.9, -0.2], [0, 0.35], [0.9, -0.2]]],
  sloth: [[[-0.7, -0.6], [0.7, -0.6], [-0.7, 0.6], [0.7, 0.6]]],
  envy: [[[-0.9, 0], [0, -0.6], [0.9, 0], [0, 0.6], [-0.9, 0]], [[0, -0.25], [0, 0.25]]],
  greed: [[[0.7, -0.7], [-0.7, -0.7], [-0.7, 0.7], [0.7, 0.7], [0.7, 0], [0, 0]]],
  lust: [[[0, 0.9], [-0.8, -0.1], [-0.45, -0.7], [0, -0.3], [0.45, -0.7], [0.8, -0.1], [0, 0.9]]],
  pride: [[[-0.8, 0.6], [-0.8, -0.6], [-0.35, 0], [0, -0.8], [0.35, 0], [0.8, -0.6], [0.8, 0.6], [-0.8, 0.6]]],
  gluttony: [[[-0.8, -0.5], [-0.4, 0.7], [0.4, 0.7], [0.8, -0.5]], [[-0.8, -0.5], [-0.4, -0.1], [0, -0.5], [0.4, -0.1], [0.8, -0.5]]],
};
/** A rune stone: a leaning black slab on its own rock, dead grey until it is fed, then lit from inside. */
export function drawStone(g: G, s: Sin, x: number, y: number, k: number, lit: boolean, t: number, sea = false): void {
  const P = (u: number, v: number): Phaser.Geom.Point => new Phaser.Geom.Point(x + u * k, y + v * k), pulse = lit ? 0.75 + 0.25 * Math.sin(t * 2.6) : 0.3;
  if (sea) {
    for (let i = 0; i < 3; i++) { const q = (t * 0.22 + i / 3) % 1; g.lineStyle(2.5, s.color, (lit ? 0.6 : 0.25) * (1 - q)); g.strokeEllipse(x, y + 42 * k, (90 + q * 220) * k, (40 + q * 110) * k); }
    // What is under it, going round.
    if (lit) for (let i = 0; i < 22; i++) { const a = t * 0.5 - i * 0.13; g.fillStyle(0x000000, 0.3); g.fillCircle(x + Math.cos(a) * 150 * k, y + 40 * k + Math.sin(a) * 82 * k, (17 - i * 0.6) * k); }
    g.fillStyle(0xffffff, 0.3); g.fillEllipse(x, y + 46 * k, 118 * k, 44 * k);
  }
  g.fillStyle(0x23242c, 1); g.fillPoints([P(-52, 48), P(-36, 26), P(38, 24), P(54, 46), P(24, 62), P(-28, 62)], true); g.fillStyle(0x3c3e4a, 1); g.fillPoints([P(-40, 42), P(-30, 28), P(32, 27), P(40, 40), P(10, 48)], true);
  if (lit) { g.fillStyle(s.color, 0.13 * pulse); g.fillCircle(x, y - 10 * k, 78 * k); g.fillStyle(s.color, 0.16 * pulse); g.fillCircle(x, y - 10 * k, 56 * k); }
  g.fillStyle(0x0c0c12, 1); g.fillPoints([P(-31, 42), P(-26, -52), P(6, -76), P(30, -46), P(29, 42)], true); g.fillStyle(0x2c2c3a, 1); g.fillPoints([P(-26, 39), P(-21, -49), P(5, -69), P(16, -48), P(17, 39)], true); g.fillStyle(0x1c1c26, 1); g.fillPoints([P(17, 39), P(16, -48), P(5, -69), P(26, -44), P(25, 39)], true);
  g.fillStyle(0x4a7a5a, 0.8); g.fillEllipse(x - 18 * k, y + 37 * k, 18 * k, 7 * k); g.fillEllipse(x + 10 * k, y + 39 * k, 22 * k, 6 * k);
  for (const [w, c, a] of [[lit ? 9 : 4.5, lit ? s.color : 0x000000, lit ? 0.35 * pulse : 0.6], [3.2, lit ? s.color : mixGrey(s.color), lit ? 1 : 0.85], [1.2, 0xffffff, lit ? pulse : 0]] as const) for (const line of GLYPHS[s.id]) for (let i = 1; i < line.length; i++) { g.lineStyle(w * k, c, a); const p = P(-4 + line[i - 1][0] * 15, -14 + line[i - 1][1] * 21), q = P(-4 + line[i][0] * 15, -14 + line[i][1] * 21); g.lineBetween(p.x, p.y, q.x, q.y); }
}
const mixGrey = (c: number): number => [16, 8, 0].reduce((n, s) => n | (Math.round(((c >> s) & 255) * 0.4 + 60) << s), 0);
