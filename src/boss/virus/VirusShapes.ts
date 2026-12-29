import Phaser from 'phaser';
import { drawCritterBall } from '../../elements/kits/ElementVisuals';
import { eye, flame, gem, hash, poly } from '../venom/VenomShapes';
import { TAU, cos, floor, mix, sin, type G, type Tone } from './VirusField';

/** The corrupted things themselves, each a picture of one element's own, seen through a `Tone` so it can be torn. */

export function brick(g: G, x: number, y: number, a: number, w: number, h: number, c: number, al = 1): void { poly(g, x, y, a, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], mix(c, 0, 0.35), al); poly(g, x, y, a, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, 0], [-w / 2, 0]], c, al); }
export function bolt(g: G, x: number, y: number, c: number, t: number): void { g.fillStyle(c, floor(t * 3) % 4 ? 0.95 : 0.3); g.fillPoints([[0, -11], [7, -11], [3, -3], [9, -3], [-3, 11], [0, 1], [-6, 1]].map(([a, b]) => new Phaser.Math.Vector2(x + a, y + b)), true); }
export const eyeOf = (g: G, x: number, y: number, r: number, a: number, c: number): void => eye(g, x, y, r, a, c, 1, 1, true);

export type Art = (g: G, x: number, y: number, a: number, t: number, c: Tone) => void;
export const fireball = (r: number, stuck?: () => boolean): Art => (g, x, y, a, t, c) => {
  flame(g, x, y, a + Math.PI, r * 2.6, t, c(0xff4a14), c(0xff9a2a)); g.fillStyle(c(0xffd24a), 1); g.fillCircle(x, y, r * 0.95); g.fillStyle(c(0xfff6d8), 1); g.fillCircle(x + cos(a) * r * 0.2, y + sin(a) * r * 0.2, r * 0.5);
  // While it is stuck, the little wheel that says so.
  if (stuck?.()) for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU; g.fillStyle(0xffffff, ((i / 8 - t * 1.4) % 1 + 1) % 1); g.fillCircle(x + cos(q) * r * 1.9, y + sin(q) * r * 1.9, 2.6); }
};
export const shard = (len: number, col: number): Art => (g, x, y, a, _t, c) => gem(g, x, y, a, len, len * 0.38, c(col));
export const ball = (r: number): Art => (g, x, y, a, _t, c) => { g.fillStyle(c(0xffb45a), 0.5); poly(g, x, y, a + Math.PI, [[0, -r * 0.8], [r * 5, 0], [0, r * 0.8]], c(0xffb45a), 0.45); drawCritterBall(g, x, y, r, c(0x3a3a44), 1); };
export const petal = (r: number): Art => (g, x, y, a, t, c) => { const q = a + sin(t * 14) * 0.4; poly(g, x, y, q, [[-r, 0], [0, -r * 0.6], [r * 1.3, 0], [0, r * 0.6]], c(0xff8ac0), 1); poly(g, x, y, q, [[-r * 0.6, 0], [0, -r * 0.2], [r, 0], [0, r * 0.2]], c(0xffd8ea), 1); };
export const ray = (len: number, col: number): Art => (g, x, y, a, _t, c) => { for (const [w, k, al] of [[9, col, 0.4], [4.6, col, 1], [2, 0xffffff, 1]] as const) { g.lineStyle(w, c(k), al); g.lineBetween(x - cos(a) * len, y - sin(a) * len, x, y); } };
export const ghost = (r: number): Art => (g, x, y, a, t, c) => {
  const w = sin(t * 6 + x * 0.02); g.fillStyle(c(0x6affc8), 0.35); g.fillCircle(x, y, r * 1.35); g.fillStyle(c(0xc8ffe8), 0.95); g.fillCircle(x, y - r * 0.15, r * 0.86);
  for (let i = -1; i <= 1; i++) g.fillTriangle(x + i * r * 0.56 - r * 0.32, y + r * 0.2, x + i * r * 0.56 + r * 0.32, y + r * 0.2, x + i * r * 0.56 + w * 4, y + r * (1.3 + (i ? 0 : 0.25)));
  for (const s of [-1, 1]) { g.fillStyle(c(0x0a1c18), 1); g.fillEllipse(x + s * r * 0.34 + cos(a) * r * 0.12, y - r * 0.24 + sin(a) * r * 0.1, r * 0.4, r * 0.56); g.fillStyle(c(0xff2a6a), 1); g.fillCircle(x + s * r * 0.34 + cos(a) * r * 0.2, y - r * 0.2 + sin(a) * r * 0.16, r * 0.11); } g.fillStyle(c(0x0a1c18), 1); g.fillEllipse(x + cos(a) * r * 0.1, y + r * 0.26, r * 0.36, r * 0.44);
};
/** A cow, the wrong way up: she runs on her back, legs in the air. */
export const cow = (r: number): Art => (g, x, y, a, t, c) => {
  const d = cos(a) < 0 ? -1 : 1, b = Math.abs(sin(t * 16)) * 4; y -= b; g.fillStyle(0x000000, 0.25); g.fillEllipse(x, y + b + r * 1.02, r * 2.2, r * 0.5);
  for (const [i, k] of [[-0.55, 0], [-0.2, 1.6], [0.25, 0.8], [0.6, 2.4]]) { const s = sin(t * 18 + k) * r * 0.22; g.lineStyle(r * 0.2, c(0xe8e0d4), 1); g.lineBetween(x + i * r, y - r * 0.6, x + i * r + s, y - r * 1.15); drawCritterBall(g, x + i * r + s, y - r * 1.2, r * 0.17, c(0x3a2c26), 1); }
  drawCritterBall(g, x, y, r, c(0xf4eee4), 1); g.fillStyle(c(0x2c2622), 1); g.fillEllipse(x - d * r * 0.4, y - r * 0.2, r * 0.7, r * 0.55); g.fillEllipse(x + d * r * 0.2, y + r * 0.46, r * 0.6, r * 0.4); g.fillStyle(c(0xffa8b8), 1); g.fillCircle(x - d * r * 0.3, y - r * 0.86, r * 0.26);
  const hx = x + d * r * 1.02, hy = y + r * 0.2; drawCritterBall(g, hx, hy, r * 0.56, c(0xf4eee4), 1); g.fillStyle(c(0xffb0b8), 1); g.fillEllipse(hx + d * r * 0.26, hy - r * 0.24, r * 0.56, r * 0.4); g.fillStyle(c(0xe8dcb0), 1); for (const s of [-1, 1]) g.fillTriangle(hx + s * r * 0.3 - 3, hy + r * 0.42, hx + s * r * 0.3 + 3, hy + r * 0.42, hx + s * r * 0.44, hy + r * 0.86); eye(g, hx, hy + r * 0.14, r * 0.2, a, 0xff2a6a);
};
export const scrap = (r: number, n: number): Art => (g, x, y, a, t, c) => {
  const q = a + t * 5; if (n % 3 === 0) { brick(g, x, y, q, r * 2.4, r * 0.7, c(0x8a94a4)); brick(g, x + cos(q) * r * 1.1, y + sin(q) * r * 1.1, q + 1.57, r * 1.3, r * 0.6, c(0xb0bac8)); }
  else if (n % 3 === 1) { g.lineStyle(r * 0.6, c(0x9aa4b4), 1); g.strokeCircle(x, y, r * 0.8); for (let i = 0; i < 6; i++) brick(g, x + cos(q + i * 1.047) * r * 1.2, y + sin(q + i * 1.047) * r * 1.2, q + i * 1.047, r * 0.6, r * 0.5, c(0x9aa4b4)); } else { g.lineStyle(r * 0.62, c(0xd0342c), 1); g.beginPath(); g.arc(x, y, r * 0.8, q, q + Math.PI); g.strokePath(); for (const s of [0, Math.PI]) brick(g, x + cos(q + s) * r * 0.8, y + sin(q + s) * r * 0.8, q + Math.PI / 2, r * 0.7, r * 0.62, c(0xe8ecf2)); }
};
export const chakram = (r: number): Art => (g, x, y, _a, t, c) => { const q = t * 16; g.fillStyle(c(0xffffff), 0.12); g.fillCircle(x, y, r * 1.5); for (let i = 0; i < 6; i++) poly(g, x, y, q + (i / 6) * TAU, [[r * 0.6, -r * 0.2], [r * 1.5, r * 0.3], [r * 0.7, r * 0.5]], c(0xc0203a), 1); g.lineStyle(r * 0.42, c(0xaab2c0), 1); g.strokeCircle(x, y, r * 0.76); g.lineStyle(r * 0.12, c(0xffffff), 0.9); g.strokeCircle(x, y, r * 0.86); };
/** A picture frozen in a block of ice. */
export function statue(g: G, x: number, y: number, r: number, col: number, c: Tone, k: number): void {
  poly(g, x, y, -Math.PI / 2, [[-r * 1.3, -r], [r * 0.7, -r * 1.15], [r * 1.6, 0], [r * 0.9, r * 1.1], [-r * 1.3, r]], c(0x8adcff), 0.42); g.fillStyle(c(mix(col, 0x9adfff, 0.5)), 0.95); g.fillCircle(x, y, r * 0.8); g.fillStyle(c(0xf4fbff), 1); for (const s of [-1, 1]) g.fillCircle(x + s * r * 0.3, y - r * 0.14, r * 0.2); g.fillStyle(c(0x0a1420), 1); for (const s of [-1, 1]) g.fillCircle(x + s * r * 0.3, y - r * 0.14, r * 0.09);
  g.lineStyle(2, c(0xffffff), 0.85); g.lineBetween(x - r * 0.6, y - r, x - r * 0.2, y - r * 1.4); g.lineBetween(x + r * 0.5, y - r * 0.8, x + r * 0.8, y - r * 0.2); for (let i = 0; i < k * 7; i++) { const a = hash(i) * TAU; g.lineBetween(x, y, x + cos(a) * r * 1.2, y + sin(a) * r * 1.2); }
}
export function fist(g: G, x: number, y: number, r: number, c: Tone): void { for (let i = 0; i < 4; i++) drawCritterBall(g, x + (i - 1.5) * r * 0.5, y + r * 0.36, r * 0.34, c(0xc98250), 1); drawCritterBall(g, x, y, r * 0.86, c(0xb06a3c), 1); drawCritterBall(g, x - r * 0.8, y + r * 0.05, r * 0.34, c(0xc98250), 1); brick(g, x, y - r * 1.05, 1.57, r * 0.9, r * 0.9, c(0x8a5230)); g.lineStyle(2, c(0x6a3c20), 0.8); g.lineBetween(x - r * 0.4, y - r * 0.2, x + r * 0.1, y + r * 0.1); g.lineBetween(x + r * 0.1, y + r * 0.1, x + r * 0.5, y - r * 0.1); }
export function drone(g: G, x: number, y: number, r: number, t: number, c: Tone): void { g.fillStyle(0x000000, 0.22); g.fillEllipse(x, y + r * 2.2, r * 2, r * 0.6); for (const s of [-1, 1]) { g.lineStyle(3, c(0x2a2a30), 1); g.lineBetween(x, y, x + s * r * 1.3, y - r * 0.6); g.fillStyle(c(0xd8e0ea), 0.5); g.fillEllipse(x + s * r * 1.3, y - r * 0.72, r * (1.2 + sin(t * 60) * 0.3), r * 0.26); } drawCritterBall(g, x, y, r * 0.86, c(0x2c2630), 1); eye(g, x, y + r * 0.08, r * 0.42, 1.57, c(0xffb03a)); g.fillStyle(c(0x4a2a5a), 1); g.fillCircle(x, y + r * 0.98, r * 0.24); }
export function funnel(g: G, x: number, y: number, r: number, t: number, c: Tone): void { for (let i = 0; i < 8; i++) { const k = i / 7, w = r * (0.35 + k * 0.95); g.fillStyle(c(i % 2 ? 0xdcecf4 : 0xa8c4d4), 0.55); g.fillEllipse(x + sin(t * 7 + i * 0.8) * 7 * k, y + r * 0.7 - k * r * 2.3, w * 2, r * 0.5); } g.fillStyle(c(0x5a4a3a), 0.9); for (let i = 0; i < 6; i++) { const a = t * 6 + i, k = (i * 0.17 + t * 0.5) % 1; g.fillRect(x + cos(a) * r * (0.4 + k) - 3, y + r * 0.6 - k * r * 2 + sin(a) * 4 - 3, 6, 6); } }
