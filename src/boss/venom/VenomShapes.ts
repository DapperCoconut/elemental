import Phaser from 'phaser';
import { mixRgb } from '../../elements/kits/ElementVisuals';
import { TAU, type G } from './VenomTypes';

/** The small shapes the whole fight is drawn out of. */

export const cos = Math.cos, sin = Math.sin;
export const mix = mixRgb;
const P = (x: number, y: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x, y);
/** Always the same number for the same seed. */
export const hash = (n: number): number => { const s = sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** A closed outline from points given as [along, across] of an axis at (x, y) pointing along `a`. */
export function poly(g: G, x: number, y: number, a: number, pts: readonly (readonly [number, number])[], color: number, alpha = 1): void {
  const c = cos(a), s = sin(a);
  g.fillStyle(color, alpha);
  g.fillPoints(pts.map(([u, v]) => P(x + u * c - v * s, y + u * s + v * c)), true);
}
export function line(g: G, pts: readonly (readonly [number, number])[], w: number, color: number, alpha = 1): void {
  g.lineStyle(w, color, alpha);
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokePath();
}
/** A wobbling puddle or lump. */
export function blob(g: G, x: number, y: number, rx: number, ry: number, t: number, seed: number, color: number, alpha = 1, rough = 0.12, n = 14): void {
  g.fillStyle(color, alpha);
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = 1 + sin(a * 3 + seed * 7 + t) * rough + sin(a * 5 - seed * 3 - t * 0.7) * rough * 0.6; pts.push(P(x + cos(a) * rx * k, y + sin(a) * ry * k)); }
  g.fillPoints(pts, true);
}
/** A tongue of flame from (x, y), leaning along `a`. */
export function flame(g: G, x: number, y: number, a: number, h: number, t: number, outer: number, inner: number, alpha = 1): void {
  const sway = sin(t * 9 + x * 0.3) * h * 0.14;
  poly(g, x, y, a, [[0, -h * 0.34], [h * 0.45, -h * 0.3 + sway * 0.4], [h, sway], [h * 0.45, h * 0.3 + sway * 0.4], [0, h * 0.34], [-h * 0.16, 0]], outer, alpha);
  poly(g, x, y, a, [[0, -h * 0.18], [h * 0.32, -h * 0.13], [h * 0.62, sway * 0.7], [h * 0.32, h * 0.13], [0, h * 0.18], [-h * 0.08, 0]], inner, alpha);
}
/** A cut stone: lit on one side. */
export function gem(g: G, x: number, y: number, a: number, len: number, w: number, color: number, alpha = 1): void {
  poly(g, x, y, a, [[-len * 0.3, 0], [0, -w], [len, 0], [0, w]], mix(color, 0x000000, 0.25), alpha);
  poly(g, x, y, a, [[-len * 0.3, 0], [0, -w], [len, 0]], mix(color, 0xffffff, 0.35), alpha);
  line(g, [[x - cos(a) * len * 0.2, y - sin(a) * len * 0.2], [x + cos(a) * len * 0.85, y + sin(a) * len * 0.85]], 1.2, 0xffffff, alpha * 0.7);
}
export function spike(g: G, x: number, y: number, a: number, len: number, w: number, color: number, alpha = 1): void {
  poly(g, x, y, a, [[0, -w], [len, 0], [0, w]], mix(color, 0x000000, 0.3), alpha);
  poly(g, x, y, a, [[0, -w], [len, 0], [0, 0]], color, alpha);
}
/** Forked lightning between two points, a new shape every few frames. */
export function zap(g: G, x0: number, y0: number, x1: number, y1: number, t: number, color: number, w = 3, alpha = 1): void {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.max(3, Math.round(d / 26)), nx = -(y1 - y0) / d, ny = (x1 - x0) / d, k = Math.floor(t * 18);
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const j = i && i < n ? (hash(i * 3.1 + k * 7.7 + x0) - 0.5) * Math.min(30, d * 0.22) : 0; pts.push([x0 + ((x1 - x0) * i) / n + nx * j, y0 + ((y1 - y0) * i) / n + ny * j]); }
  line(g, pts, w * 2.6, color, alpha * 0.28); line(g, pts, w, color, alpha); line(g, pts, w * 0.4, 0xffffff, alpha);
}
export function cog(g: G, x: number, y: number, r: number, a: number, color: number, alpha = 1, teeth = 8): void {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < teeth * 4; i++) { const q = a + (i / (teeth * 4)) * TAU, k = i % 4 < 2 ? r : r * 0.76; pts.push(P(x + cos(q) * k, y + sin(q) * k)); }
  g.fillStyle(mix(color, 0x000000, 0.35), alpha); g.fillPoints(pts, true);
  g.fillStyle(color, alpha); g.fillCircle(x, y, r * 0.66);
  g.fillStyle(mix(color, 0x000000, 0.6), alpha); g.fillCircle(x, y, r * 0.26);
  g.fillStyle(mix(color, 0xffffff, 0.5), alpha * 0.7); g.fillEllipse(x - r * 0.24, y - r * 0.3, r * 0.4, r * 0.2);
}
/** An eyeball that looks along `a`. `open` 0–1. */
export function eye(g: G, x: number, y: number, r: number, a: number, iris: number, open = 1, alpha = 1, slit = false): void {
  if (open < 0.08) { g.lineStyle(Math.max(1, r * 0.25), 0x140608, alpha); g.lineBetween(x - r, y, x + r, y); return; }
  g.fillStyle(0x120608, alpha); g.fillEllipse(x, y, r * 2.4, r * 2.4 * open);
  g.fillStyle(0xf6efe0, alpha); g.fillEllipse(x, y, r * 2, r * 2 * open);
  const px = x + cos(a) * r * 0.36, py = y + sin(a) * r * 0.32 * open;
  g.fillStyle(iris, alpha); g.fillEllipse(px, py, r * 1.16, r * 1.16 * open);
  g.fillStyle(0x08040a, alpha); g.fillEllipse(px, py, r * (slit ? 0.24 : 0.6), r * (slit ? 1 : 0.6) * open);
  g.fillStyle(0xffffff, alpha * 0.9); g.fillCircle(px - r * 0.22, py - r * 0.24 * open, r * 0.17);
}
export function leaf(g: G, x: number, y: number, a: number, len: number, color: number, alpha = 1): void {
  poly(g, x, y, a, [[0, 0], [len * 0.35, -len * 0.26], [len, 0], [len * 0.35, len * 0.26]], mix(color, 0x000000, 0.25), alpha);
  poly(g, x, y, a, [[0, 0], [len * 0.35, -len * 0.26], [len, 0]], color, alpha);
}
/** A mouth in something: lips, dark, teeth. */
export function maw(g: G, x: number, y: number, a: number, w: number, open: number, lip: number, alpha = 1): void {
  const h = w * 0.2 + w * 0.7 * open, c = cos(a), s = sin(a), at = (u: number, v: number): Phaser.Math.Vector2 => P(x + u * c - v * s, y + u * s + v * c);
  const oval = (k: number): Phaser.Math.Vector2[] => Array.from({ length: 14 }, (_, i) => at(cos((i / 14) * TAU) * h * 0.5 * k, sin((i / 14) * TAU) * w * 0.5 * k));
  g.fillStyle(lip, alpha); g.fillPoints(oval(1.22), true);
  g.fillStyle(0x16040a, alpha); g.fillPoints(oval(1), true);
  if (h < 5) return;
  g.fillStyle(0xf2e8cc, alpha);
  for (let i = -2; i <= 2; i++) for (const e of [-1, 1]) { const v = i * w * 0.17, b = e * h * 0.5 * Math.sqrt(Math.max(0, 1 - (v / (w * 0.5)) ** 2)); g.fillPoints([at(b, v - w * 0.07), at(b, v + w * 0.07), at(b * 0.3, v)], true); }
}
/** Seven-segment figures: they stay crisp at any size. */
const SEG = [0x77, 0x24, 0x5d, 0x6d, 0x2e, 0x6b, 0x7b, 0x25, 0x7f, 0x6f];
export function digit(g: G, x: number, y: number, n: number, h: number, color: number, alpha = 1): void {
  const m = SEG[Math.abs(Math.round(n)) % 10], w = h * 0.5, l = x - w / 2, r = x + w / 2, t = y - h / 2, b = y + h / 2;
  g.lineStyle(Math.max(1.6, h * 0.15), color, alpha);
  if (m & 1) g.lineBetween(l, t, r, t); if (m & 2) g.lineBetween(l, t, l, y); if (m & 4) g.lineBetween(r, t, r, y); if (m & 8) g.lineBetween(l, y, r, y);
  if (m & 16) g.lineBetween(l, y, l, b); if (m & 32) g.lineBetween(r, y, r, b); if (m & 64) g.lineBetween(l, b, r, b);
}
export function note(g: G, x: number, y: number, r: number, color: number, alpha = 1): void {
  g.fillStyle(color, alpha); g.fillEllipse(x - r * 0.3, y + r * 0.55, r * 1.1, r * 0.8);
  g.lineStyle(Math.max(1.6, r * 0.2), color, alpha); g.lineBetween(x + r * 0.2, y + r * 0.5, x + r * 0.2, y - r); g.lineBetween(x + r * 0.2, y - r, x + r * 0.8, y - r * 0.5);
}
export function card(g: G, x: number, y: number, a: number, h: number, ink: number, alpha = 1, back?: number): void {
  const w = h * 0.34;
  poly(g, x, y, a, [[-h / 2 - 1.5, -w - 1.5], [h / 2 + 1.5, -w - 1.5], [h / 2 + 1.5, w + 1.5], [-h / 2 - 1.5, w + 1.5]], 0x14100c, alpha);
  poly(g, x, y, a, [[-h / 2, -w], [h / 2, -w], [h / 2, w], [-h / 2, w]], back ?? 0xfaf4e2, alpha);
  poly(g, x, y, a, [[-h * 0.24, 0], [0, -w * 0.6], [h * 0.24, 0], [0, w * 0.6]], ink, alpha);
}
/** Soft light. */
export function glow(g: G, x: number, y: number, r: number, color: number, alpha: number): void { for (let k = 4; k >= 1; k--) { g.fillStyle(color, alpha * 0.32); g.fillCircle(x, y, (r * k) / 4); } }
