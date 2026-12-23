import { mixC, type G } from '../../../../isles/art/IsleArt';
import type { Pt } from '../../JourneyTypes';
import { post } from '../kit';

/** Shapes more than one of this isle's rooms draws with. */

export const GOLD = 0xe8b84a, SILK = 0xf4f0e8, INK = 0x140e14;

export function poly(g: G, pts: [number, number][], c: number, a = 1): void { g.fillStyle(c, a); g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); g.fillPath(); }

/** A round body, ball feet and ball hands. `step` swings them. */
export function orb(g: G, x: number, y: number, r: number, c: number, step = 0, hands: Pt[] | null = null, feet = 0x2a2028): void {
  g.fillStyle(0x0a0608, 0.35); g.fillEllipse(x, y + r * 1.12, r * 2.1, r * 0.55);
  for (const s of [-1, 1]) { const fy = y + r * 0.98 + Math.max(0, Math.sin(step + (s > 0 ? Math.PI : 0))) * -r * 0.28; g.fillStyle(INK, 1); g.fillCircle(x + s * r * 0.46, fy, r * 0.33); g.fillStyle(feet, 1); g.fillCircle(x + s * r * 0.46, fy - 1, r * 0.25); }
  g.fillStyle(INK, 1); g.fillCircle(x, y, r + 2.5); g.fillStyle(c, 1); g.fillCircle(x, y, r); g.fillStyle(mixC(c, 0x000000, 0.22), 1); g.slice(x, y, r, 0.25, Math.PI - 0.25); g.fillPath();
  g.fillStyle(mixC(c, 0xffffff, 0.4), 0.75); g.fillEllipse(x - r * 0.34, y - r * 0.5, r * 0.62, r * 0.34);
  for (const h of hands ?? [{ x: x - r * 1.12, y: y + r * 0.28 + Math.sin(step) * r * 0.2 }, { x: x + r * 1.12, y: y + r * 0.28 - Math.sin(step) * r * 0.2 }]) { g.fillStyle(INK, 1); g.fillCircle(h.x, h.y, r * 0.32); g.fillStyle(mixC(c, 0xffffff, 0.12), 1); g.fillCircle(h.x, h.y - 1, r * 0.23); }
}
/** Big round eyes, looking along `a`. */
export function eyes(g: G, x: number, y: number, r: number, a: number, c = 0xffffff): void {
  for (const s of [-1, 1]) { g.fillStyle(INK, 1); g.fillCircle(x + s * r * 0.4, y, r * 0.33); g.fillStyle(c, 1); g.fillCircle(x + s * r * 0.4, y, r * 0.26); g.fillStyle(INK, 1); g.fillCircle(x + s * r * 0.4 + Math.cos(a) * r * 0.09, y + Math.sin(a) * r * 0.09, r * 0.13); g.fillStyle(0xffffff, 1); g.fillCircle(x + s * r * 0.4 - r * 0.05, y - r * 0.08, r * 0.05); }
}
export function shutEyes(g: G, x: number, y: number, r: number, c = INK): void { g.lineStyle(Math.max(1.6, r * 0.1), c, 1); for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * 0.4, y - r * 0.08, r * 0.2, 0.25, Math.PI - 0.25); g.strokePath(); } }
/** The Maestro's white silk: he had it tied round their throats. It has slipped. */
export function blindfold(g: G, x: number, y: number, r: number, t: number): void {
  g.fillStyle(INK, 1); g.fillRoundedRect(x - r - 1, y - r * 0.27 - 1.5, r * 2 + 2, r * 0.5 + 3, 3); g.fillStyle(SILK, 1); g.fillRoundedRect(x - r, y - r * 0.27, r * 2, r * 0.5, 3);
  g.lineStyle(1.3, 0xb8a8b8, 1); g.lineBetween(x - r * 0.8, y - r * 0.02, x + r * 0.75, y + r * 0.06); g.lineBetween(x - r * 0.5, y - r * 0.14, x + r * 0.3, y - r * 0.1);
  for (const n of [0, 1]) { const w = Math.sin(t * 4 + n * 1.4 + x * 0.02) * r * 0.16; poly(g, [[x + r * 0.92, y - r * 0.2], [x + r * 0.92, y + r * 0.12], [x + r * (1.62 - n * 0.1), y + r * (0.36 + n * 0.32) + w], [x + r * (1.7 - n * 0.24), y + r * (0.08 + n * 0.34) + w]], n ? 0xd8ccd8 : SILK); }
}
/** A bell hanging from (x, y), leaning by `a`. */
export function bell(g: G, x: number, y: number, s: number, a: number, c = 0xc8903a): void {
  const P = (px: number, py: number): [number, number] => [x + (px * Math.cos(a) - py * Math.sin(a)) * s, y + (px * Math.sin(a) + py * Math.cos(a)) * s];
  const clap = P(Math.sin(a * 3) * -7, 45); g.fillStyle(INK, 1); g.fillCircle(clap[0], clap[1], 6 * s); g.fillStyle(0x6a5a50, 1); g.fillCircle(clap[0], clap[1], 4 * s);
  poly(g, [P(-9, -3), P(9, -3), P(17, 16), P(21, 34), P(31, 45), P(-31, 45), P(-21, 34), P(-17, 16)], INK); poly(g, [P(-6, 0), P(6, 0), P(14, 17), P(18, 35), P(26, 42), P(-26, 42), P(-18, 35), P(-14, 17)], c);
  poly(g, [P(-4, 3), P(1, 3), P(-3, 18), P(-6, 38), P(-14, 38), P(-11, 18)], mixC(c, 0xffffff, 0.5)); poly(g, [P(9, 8), P(14, 17), P(18, 35), P(26, 42), P(15, 42), P(11, 26)], mixC(c, 0x000000, 0.28));
  const l = P(-17.5, 33), q = P(17.5, 33); g.lineStyle(2.5 * s, mixC(c, 0x000000, 0.45), 1); g.lineBetween(l[0], l[1], q[0], q[1]); g.fillStyle(INK, 1); g.fillCircle(x, y - 3 * s, 5 * s); g.fillStyle(c, 1); g.fillCircle(x, y - 3 * s, 3 * s);
}
/** The gongs people hung up so there would always be somewhere else to be. `ready` 0–1. */
export function gong(g: G, hi: G, x: number, y: number, ready: number, swing: number): void {
  for (const s of [-1, 1]) post(g, x + s * 27, y + 2, 60, 0x6a4a38, true);
  hi.fillStyle(INK, 1); hi.fillRoundedRect(x - 38, y - 66, 76, 11, 5); hi.fillStyle(0x9a3a34, 1); hi.fillRoundedRect(x - 36, y - 64, 72, 7, 3); for (const s of [-1, 1]) { hi.fillStyle(GOLD, 1); hi.fillCircle(x + s * 37, y - 60, 4.5); }
  const cx = x + swing * 7, cy = y - 31, c = mixC(0x7a6248, 0xd8a23e, ready); hi.lineStyle(2, 0x2a1c18, 1); hi.lineBetween(x - 11, y - 57, cx - 11, cy - 15); hi.lineBetween(x + 11, y - 57, cx + 11, cy - 15);
  hi.fillStyle(INK, 1); hi.fillEllipse(cx, cy, 44 - Math.abs(swing) * 6, 44); hi.fillStyle(c, 1); hi.fillEllipse(cx, cy, 39 - Math.abs(swing) * 6, 39); hi.lineStyle(2, mixC(c, 0x000000, 0.35), 1); hi.strokeEllipse(cx, cy, 28 - Math.abs(swing) * 5, 28); hi.fillStyle(mixC(c, 0xffffff, 0.45), 1); hi.fillEllipse(cx - 1, cy - 1, 13, 13); hi.fillStyle(0xffffff, 0.5); hi.fillEllipse(cx - 10, cy - 11, 9, 5);
}
/** A quaver, for the air. */
export function quaver(g: G, x: number, y: number, s: number, c: number, a = 1): void { g.fillStyle(c, a); g.fillEllipse(x, y, 9 * s, 7 * s); g.fillRect(x + 3 * s, y - 17 * s, 2 * s, 17 * s); g.fillTriangle(x + 4 * s, y - 17 * s, x + 12 * s, y - 10 * s, x + 4 * s, y - 11 * s); }
/** Sound, going outward. `loud` sets how far. */
export function ripples(g: G, x: number, y: number, t: number, loud: number, c: number, reach = 74): void {
  for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1, r = 16 + u * reach * (0.6 + loud * 0.42), a = Math.min(1, loud) * (1 - u) * 0.55; g.lineStyle(4.5 * (1 - u) + 1, c, a); g.strokeEllipse(x, y, r * 2, r * 1.5); }
}
/** An organ pipe standing up from (x, y). */
export function pipe(g: G, x: number, y: number, w: number, h: number, c = 0xc8d0d8, mouth = 0): void {
  g.fillStyle(0x0a0608, 0.4); g.fillEllipse(x, y + 3, w * 1.7, w * 0.5); poly(g, [[x - w / 2 - 2, y - w * 0.9], [x + w / 2 + 2, y - w * 0.9], [x + 4, y + 3], [x - 4, y + 3]], INK); g.fillStyle(INK, 1); g.fillRect(x - w / 2 - 2, y - h - 2, w + 4, h - w * 0.8);
  poly(g, [[x - w / 2, y - w * 0.9], [x + w / 2, y - w * 0.9], [x + 2, y], [x - 2, y]], mixC(c, 0x000000, 0.25)); g.fillStyle(c, 1); g.fillRect(x - w / 2, y - h, w, h - w * 0.86); g.fillStyle(mixC(c, 0xffffff, 0.6), 1); g.fillRect(x - w * 0.3, y - h + 2, w * 0.16, h - w); g.fillStyle(mixC(c, 0x000000, 0.3), 1); g.fillRect(x + w * 0.24, y - h, w * 0.26, h - w * 0.86);
  g.fillStyle(INK, 1); g.fillEllipse(x, y - h, w, w * 0.34); poly(g, [[x - w * 0.34, y - w * 1.05], [x + w * 0.34, y - w * 1.05], [x + w * 0.24, y - w * (1.5 + mouth * 0.3)], [x - w * 0.24, y - w * (1.5 + mouth * 0.3)]], INK);
}
