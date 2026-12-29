import Phaser from 'phaser';
import type { GiverId } from '../../quests/QuestTypes';
import { drawPlank } from '../Woodwork';
import { drawVial } from '../Glassware';
import { fillStar } from '../Shapes';
import { mix } from '../Theme';

/**
 * The eight places on the Quest Board, painted. Each has what stands behind its keeper (`back`), the counter in front of
 * them (`front`) and whatever moves (`live`, redrawn every frame it is in view). Local coordinates: a stall is `STALL_W`
 * wide with its keeper at the middle, the counter's top at `COUNTER_Y`; the last one is painted `LAST_W` wide so the
 * board can slide past its end.
 */

type G = Phaser.GameObjects.Graphics;
export const STALL_W = 620;
export const LAST_W = 1100;
export const COUNTER_Y = 402;
const FLOOR = 470, H = 640, MID = STALL_W / 2;

export interface Stall { back(g: G): void; front(g: G): void; live(g: G, t: number): void }

const dice = (seed: number): (() => number) => { let s = seed; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };
const poly = (g: G, pts: [number, number][], c: number, a = 1): void => {
  g.fillStyle(c, a); g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath(); g.fillPath();
};
const line = (g: G, pts: [number, number][], w: number, c: number, a = 1): void => {
  g.lineStyle(w, c, a); g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokePath();
};
/** A floor line, cut off where the stall ends so it never runs onto the next one's floor. */
const seam = (g: G, x1: number, y1: number, x2: number, y2: number, w: number, c: number, a = 1): void => {
  const edge = x2 < 0 ? 0 : x2 > STALL_W ? STALL_W : x2, k = x2 === x1 ? 1 : (edge - x1) / (x2 - x1);
  if (x1 >= 0 && x1 <= STALL_W) line(g, [[x1, y1], [edge, y1 + (y2 - y1) * k]], w, c, a);
};
const inX = (x: number): number => Math.max(0, Math.min(STALL_W, x));
/** Top to bottom, in bands. */
const wash = (g: G, x: number, y: number, w: number, h: number, a: number, b: number, n = 18): void => {
  for (let i = 0; i < n; i++) { g.fillStyle(mix(a, b, i / (n - 1)), 1); g.fillRect(x, y + (h * i) / n, w, h / n + 1); }
};
const glow = (g: G, x: number, y: number, r: number, c: number, a: number, n = 7): void => {
  for (let k = n; k >= 1; k--) { g.fillStyle(c, a / n * 1.5); g.fillCircle(x, y, (r * k) / n); }
};
const shadowUnder = (g: G, x: number, y: number, w: number): void => { g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y, w, w * 0.12); };

// ── Hunt: a log lodge, lamplit ──────────────────────────────────────────

const antlers = (g: G, x: number, y: number, s: number): void => {
  // The board, the skull, then two racks of tines.
  poly(g, [[x - 26 * s, y - 20 * s], [x + 26 * s, y - 20 * s], [x + 22 * s, y + 22 * s], [x, y + 36 * s], [x - 22 * s, y + 22 * s]], 0x3a1f10);
  poly(g, [[x - 21 * s, y - 16 * s], [x + 21 * s, y - 16 * s], [x + 18 * s, y + 19 * s], [x, y + 30 * s], [x - 18 * s, y + 19 * s]], 0x6a3a1c);
  g.fillStyle(0xe8dcc0, 1); g.fillEllipse(x, y - 4 * s, 22 * s, 26 * s); g.fillEllipse(x, y + 13 * s, 12 * s, 22 * s);
  g.fillStyle(0x1a0e08, 1); g.fillEllipse(x - 6 * s, y - 3 * s, 6 * s, 8 * s); g.fillEllipse(x + 6 * s, y - 3 * s, 6 * s, 8 * s); g.fillEllipse(x, y + 18 * s, 4 * s, 6 * s);
  for (const d of [-1, 1]) {
    const p = (a: number, b: number): [number, number] => [x + d * a * s, y + b * s];
    line(g, [p(6, -15), p(24, -30), p(38, -54), p(40, -80)], 6 * s, 0xb59a6a);
    line(g, [p(6, -15), p(24, -30), p(38, -54), p(40, -80)], 2.5 * s, 0xe0caa0);
    for (const [ax, ay, bx, by] of [[24, -30, 20, -56], [32, -42, 56, -56], [38, -56, 58, -78], [39, -66, 26, -84]]) { line(g, [p(ax, ay), p(bx, by)], 4 * s, 0xb59a6a); line(g, [p(ax, ay), p(bx, by)], 1.6 * s, 0xe0caa0); }
  }
};
const pelt = (g: G, x: number, y: number, s: number, c: number): void => {
  poly(g, [[x, y - 58 * s], [x + 14 * s, y - 44 * s], [x + 40 * s, y - 50 * s], [x + 30 * s, y - 24 * s], [x + 26 * s, y + 18 * s], [x + 42 * s, y + 46 * s], [x + 16 * s, y + 38 * s], [x + 5 * s, y + 76 * s], [x - 5 * s, y + 76 * s], [x - 16 * s, y + 38 * s], [x - 42 * s, y + 46 * s], [x - 26 * s, y + 18 * s], [x - 30 * s, y - 24 * s], [x - 40 * s, y - 50 * s], [x - 14 * s, y - 44 * s]], mix(c, 0x000000, 0.35));
  poly(g, [[x, y - 48 * s], [x + 12 * s, y - 36 * s], [x + 22 * s, y - 20 * s], [x + 18 * s, y + 18 * s], [x + 10 * s, y + 34 * s], [x, y + 60 * s], [x - 10 * s, y + 34 * s], [x - 18 * s, y + 18 * s], [x - 22 * s, y - 20 * s], [x - 12 * s, y - 36 * s]], c);
  const r = dice(Math.round(x * 7 + y));
  for (let i = 0; i < 34; i++) { const px = x + (r() - 0.5) * 34 * s, py = y + (r() - 0.45) * 84 * s; line(g, [[px, py], [px + (r() - 0.5) * 3, py + 7 * s]], 1.2, mix(c, r() > 0.5 ? 0xffffff : 0x000000, 0.25), 0.7); }
};

const HUNT: Stall = {
  back(g) {
    // Stacked logs, each a cylinder: dark seam, lit shoulder, grain, knots.
    const r = dice(91);
    for (let y = 0, i = 0; y < FLOOR; y += 34, i++) {
      const base = mix(0x5a3218, 0x3a1e0e, r() * 0.7);
      wash(g, 0, y, STALL_W, 34, mix(base, 0xffb060, 0.13), mix(base, 0x000000, 0.55), 9);
      g.fillStyle(0x120804, 1); g.fillRect(0, y + 32, STALL_W, 3);
      for (let k = 0; k < 7; k++) { const x = r() * STALL_W, l = 40 + r() * 110, yy = y + 6 + r() * 20; line(g, [[x, yy], [x + l * 0.5, yy + r() * 2 - 1], [x + l, yy]], 1, mix(base, 0x000000, 0.4), 0.7); }
      if (i % 2) { const x = 30 + r() * 560; g.fillStyle(mix(base, 0x000000, 0.5), 1); g.fillEllipse(x, y + 16, 15, 10); g.fillStyle(mix(base, 0xffa050, 0.18), 1); g.fillEllipse(x, y + 16, 8, 5); }
    }
    // Corner posts with sawn log ends poking past them.
    for (const x of [0, STALL_W - 34]) { wash(g, x, 0, 34, FLOOR, 0x4a2814, 0x2a1408, 6); g.fillStyle(0x000000, 0.35); g.fillRect(x ? x - 6 : 34, 0, 6, FLOOR); for (let y = 8; y < FLOOR - 20; y += 34) { g.fillStyle(0x8a5a30, 1); g.fillCircle(x + 17, y + 10, 12); g.lineStyle(1.2, 0x4a2814, 0.9); g.strokeCircle(x + 17, y + 10, 8); g.strokeCircle(x + 17, y + 10, 4); } }
    wash(g, 0, FLOOR, STALL_W, H - FLOOR, 0x3a2112, 0x140a05);
    for (let i = 0; i < 9; i++) seam(g, MID + (i - 4) * 74, FLOOR, MID + (i - 4) * 126, H, 2, 0x0e0603, 0.7);
    // A square window on a cold blue night, pines and a moon.
    g.fillStyle(0x24120a, 1); g.fillRect(64, 138, 122, 118); wash(g, 72, 146, 106, 102, 0x16264a, 0x2c4a6a, 8);
    glow(g, 148, 172, 26, 0xdfeaff, 0.25); g.fillStyle(0xf0f4ff, 1); g.fillCircle(148, 172, 9);
    for (const [x, h] of [[84, 56], [104, 72], [128, 48], [154, 62], [172, 46]]) for (let k = 0; k < 3; k++) poly(g, [[x - 13 + k * 2, 248 - h * 0.22 * k], [x + 13 - k * 2, 248 - h * 0.22 * k], [x, 248 - h * (0.45 + k * 0.27)]], 0x081420);
    g.fillStyle(0x3a2010, 1); g.fillRect(122, 146, 6, 102); g.fillRect(72, 194, 106, 6);
    g.lineStyle(3, 0x6a3c1c, 1); g.strokeRect(66, 140, 118, 114); drawPlank(g, 54, 254, 142, 10, { seed: 5 });
    antlers(g, MID, 172, 1.05);
    pelt(g, 470, 218, 0.92, 0x9a6238); pelt(g, 552, 238, 0.78, 0x7a7680);
    // Bow and quiver on pegs.
    g.lineStyle(5, 0x7a4a22, 1); g.beginPath(); g.arc(210, 330, 52, -1.25, 1.25); g.strokePath(); g.lineStyle(1.2, 0xe8e0c8, 0.9); g.lineBetween(226, 281, 226, 379);
    poly(g, [[74, 296], [104, 290], [110, 372], [86, 376]], 0x6a2e14); poly(g, [[74, 296], [104, 290], [105, 301], [75, 307]], 0x9a5a28);
    for (let i = 0; i < 4; i++) { const x = 79 + i * 7; line(g, [[x, 296], [x - 3, 262 + i * 3]], 2, 0xc8b088); poly(g, [[x - 7, 258 + i * 3], [x - 1, 258 + i * 3], [x - 1, 274 + i * 3], [x - 6, 272 + i * 3]], i % 2 ? 0xd84a2a : 0xe8e0d0); }
  },
  front(g) {
    shadowUnder(g, MID, 536, 560);
    // A split log on two stumps, bark still on it.
    for (const x of [106, 514]) { wash(g, x - 34, 432, 68, 100, 0x5a3418, 0x241008, 8); g.fillStyle(0x9a6a3a, 1); g.fillEllipse(x, 432, 68, 16); for (let k = 0; k < 6; k++) g.lineBetween(x - 28 + k * 11, 444, x - 30 + k * 11, 528); }
    wash(g, 36, COUNTER_Y, 548, 16, 0xc88a4a, 0x9a6230, 5); wash(g, 30, COUNTER_Y + 16, 560, 36, 0x5a3318, 0x24120a, 7);
    const r = dice(17);
    for (let i = 0; i < 30; i++) { const x = 40 + r() * 530; line(g, [[x, COUNTER_Y + 20 + r() * 8], [x + 6 + r() * 16, COUNTER_Y + 34 + r() * 14]], 1.6, 0x160a04, 0.6); }
    for (let i = 0; i < 9; i++) line(g, [[50 + r() * 440, COUNTER_Y + 3 + r() * 10], [110 + r() * 440, COUNTER_Y + 3 + r() * 10]], 1, 0x7a4a22, 0.5);
    // An axe sunk in it, a skinning knife, a row of teeth on a string.
    line(g, [[500, COUNTER_Y + 4], [548, COUNTER_Y - 66]], 8, 0x4a2a12); line(g, [[501, COUNTER_Y + 2], [547, COUNTER_Y - 66]], 3.5, 0xa8743c);
    poly(g, [[480, COUNTER_Y - 14], [520, COUNTER_Y - 24], [516, COUNTER_Y + 2], [488, COUNTER_Y + 9]], 0x8a96a4); poly(g, [[480, COUNTER_Y - 14], [489, COUNTER_Y - 16], [494, COUNTER_Y + 8], [488, COUNTER_Y + 9]], 0xe8f0f8);
    poly(g, [[96, COUNTER_Y + 2], [152, COUNTER_Y - 4], [164, COUNTER_Y + 2], [152, COUNTER_Y + 7]], 0xc8d2dc); g.fillStyle(0x3a1c0c, 1); g.fillRoundedRect(70, COUNTER_Y - 2, 30, 9, 4);
    line(g, [[196, COUNTER_Y + 16], [236, COUNTER_Y + 36], [276, COUNTER_Y + 38], [316, COUNTER_Y + 30], [352, COUNTER_Y + 16]], 1.6, 0xd8c8a0);
    for (const [x, y] of [[212, 24], [234, 35], [256, 38], [278, 38], [300, 34], [324, 27]]) poly(g, [[x - 4, COUNTER_Y + y], [x + 4, COUNTER_Y + y], [x, COUNTER_Y + y + 14]], 0xf0e6cc);
    // Lantern bracket (its light is alive).
    line(g, [[404, 112], [404, 150]], 2, 0x141418); g.fillStyle(0x24242a, 1); g.fillRect(392, 150, 24, 5); g.fillRect(390, 186, 28, 6); g.lineStyle(2, 0x24242a, 1); g.strokeRect(393, 155, 22, 31);
  },
  live(g, t) {
    const f = 0.8 + 0.14 * Math.sin(t * 9) + 0.06 * Math.sin(t * 23);
    glow(g, 404, 172, 130 * f, 0xff9a3c, 0.2); g.fillStyle(0xffd27a, 1); g.fillEllipse(404, 175, 9, 16 * f); g.fillStyle(0xffffff, 0.9); g.fillEllipse(404, 178, 4, 8 * f);
    for (let i = 0; i < 9; i++) { const k = (t * 0.06 + i * 0.111) % 1; g.fillStyle(0xffc070, 0.35 * Math.sin(k * Math.PI)); g.fillCircle(60 + ((i * 97) % 500) + Math.sin(t * 0.6 + i) * 16, 380 - k * 240, 1.5); }
  },
};

// ── Venom: a cellar bench, everything dripping ──────────────────────────

const VENOM: Stall = {
  back(g) {
    wash(g, 0, 0, STALL_W, FLOOR, 0x0e1c14, 0x1c3a24);
    const r = dice(44);
    for (let row = 0; row < 14; row++) for (let i = -1; i < 9; i++) {
      const x0 = i * 76 + (row % 2) * 38, x = inX(x0), w = inX(x0 + 76) - x, y = row * 34, c = mix(0x24402c, 0x122018, r());
      if (w < 12) continue;
      g.fillStyle(c, 1); g.fillRoundedRect(x + 2, y + 2, w - 4, 30, 4); g.fillStyle(mix(c, 0x9affa0, 0.14), 1); g.fillRect(x + 6, y + 3, w - 12, 2);
      if (w > 70 && r() > 0.82) { g.fillStyle(0x4a8a3a, 0.5); g.fillEllipse(x + 20 + r() * 30, y + 30, 26, 8); }
    }
    wash(g, 0, FLOOR, STALL_W, H - FLOOR, 0x1a2c1e, 0x070d09);
    for (let i = 0; i < 6; i++) for (let k = -5; k < 6; k++) { g.lineStyle(1.5, 0x060a07, 0.8); const y = FLOOR + i * i * 6 + 6; g.lineBetween(0, y, STALL_W, y); seam(g, MID + k * 66, FLOOR, MID + k * 120, H, 1.5, 0x060a07, 0.8); }
    // Copper still: a boiler, a swan neck, a coil down the wall.
    g.fillStyle(0x000000, 0.35); g.fillEllipse(110, 392, 130, 18);
    wash(g, 62, 300, 96, 92, 0xc87a3a, 0x5a2c12, 8); g.fillStyle(0xd88a48, 1); g.fillEllipse(110, 300, 96, 52); g.fillStyle(0xf0b070, 0.7); g.fillEllipse(88, 292, 22, 14);
    line(g, [[110, 276], [110, 210], [122, 188], [150, 182], [186, 196], [196, 222]], 13, 0x7a3e1a); line(g, [[108, 276], [108, 210], [121, 185], [150, 179], [186, 193]], 4, 0xe8a060);
    for (let k = 0; k < 6; k++) { g.lineStyle(6, k % 2 ? 0xc87a3a : 0x8a4a20, 1); g.strokeEllipse(196, 236 + k * 17, 42, 13); }
    for (let k = 0; k < 7; k++) { g.fillStyle(0x4a2410, 1); g.fillCircle(68 + k * 14, 326, 2.4); }
    // Two shelves of what has been made so far.
    const jar = (x: number, y: number, s: number, c: number, kind: number): void => {
      g.fillStyle(0xbfe8c8, 0.18); g.fillRoundedRect(x - 15 * s, y - 44 * s, 30 * s, 44 * s, 6);
      g.fillStyle(c, 0.85); g.fillRoundedRect(x - 13 * s, y - 28 * s, 26 * s, 26 * s, 5); g.fillStyle(mix(c, 0xffffff, 0.5), 0.8); g.fillEllipse(x, y - 28 * s, 26 * s, 6);
      if (kind === 1) { g.fillStyle(0xf4f0d8, 1); g.fillCircle(x, y - 16 * s, 7 * s); g.fillStyle(0x204a18, 1); g.fillCircle(x + 1, y - 16 * s, 3.2 * s); }
      if (kind === 2) line(g, [[x - 7, y - 6], [x + 6, y - 12], [x - 6, y - 18], [x + 5, y - 24]], 3, 0xe8f0a0);
      g.lineStyle(1.4, 0xd8ffe0, 0.55); g.strokeRoundedRect(x - 15 * s, y - 44 * s, 30 * s, 44 * s, 6); g.fillStyle(0x8a6238, 1); g.fillRect(x - 10 * s, y - 50 * s, 20 * s, 8 * s);
    };
    for (const [sy, seed] of [[196, 8], [288, 9]] as const) { drawPlank(g, 418, sy, 176, 10, { seed }); }
    jar(440, 196, 1, 0x6ad84a, 1); jar(480, 196, 0.85, 0xd84aa0, 0); jar(520, 196, 1.05, 0xe8c83a, 2); jar(564, 196, 0.9, 0x4ac8d8, 0);
    jar(446, 288, 0.9, 0x9a5cc8, 2); jar(492, 288, 1.1, 0x9cc94a, 0); jar(546, 288, 0.95, 0xe8683a, 1);
    // A pipe along the ceiling with a bad joint.
    wash(g, 0, 122, STALL_W, 15, 0x6a7a6c, 0x26302a, 5); for (const x of [150, 330, 500]) { g.fillStyle(0x4a5a4e, 1); g.fillRect(x - 9, 117, 18, 25); g.fillStyle(0x8a9a8c, 1); g.fillRect(x - 9, 119, 18, 3); }
    line(g, [[330, 140], [328, 152]], 5, 0x4ac83a, 0.8);
  },
  front(g) {
    shadowUnder(g, MID, 542, 560);
    // Slate top, tiled front, burn rings everywhere.
    wash(g, 24, COUNTER_Y, 572, 14, 0x5a6a62, 0x36443c, 4); g.fillStyle(0x0a100c, 1); g.fillRect(24, COUNTER_Y + 14, 572, 4);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 14; i++) { const c = (i + row) % 2 ? 0x2c5a3a : 0x234a30; g.fillStyle(c, 1); g.fillRect(35 + i * 39.3, COUNTER_Y + 19 + row * 36, 37, 34); g.fillStyle(0xffffff, 0.07); g.fillRect(37 + i * 39.3, COUNTER_Y + 21 + row * 36, 33, 4); }
    for (const [x, w] of [[180, 34], [398, 26], [430, 40]]) { g.lineStyle(2.5, 0x141c16, 0.75); g.strokeEllipse(x, COUNTER_Y + 7, w, 7); }
    // Acid eating its way down the front.
    for (const [x, l] of [[442, 44], [456, 72], [472, 30]]) { g.fillStyle(0x7ae84a, 0.9); g.fillRoundedRect(x - 4, COUNTER_Y + 4, 8, l, 4); g.fillStyle(0xd8ff9a, 0.9); g.fillCircle(x, COUNTER_Y + l + 2, 4.6); }
    g.fillStyle(0x7ae84a, 0.9); g.fillEllipse(454, COUNTER_Y + 6, 66, 9);
    drawVial(g, 'round', 92, COUNTER_Y + 4, 15, 50, 0x66cc44, { lit: 0.4, t: 0, fill: 0.7 }); drawVial(g, 'round', 134, COUNTER_Y + 5, 11, 38, 0xc84ad8, { lit: 0.3, t: 1, fill: 0.6 });
    // The snake that lives here, coiled round a skull.
    const sx = 530, sy = COUNTER_Y - 6;
    g.fillStyle(0xe8e2cc, 1); g.fillCircle(sx, sy - 16, 17); g.fillRoundedRect(sx - 9, sy - 6, 18, 12, 3); g.fillStyle(0x14201a, 1); g.fillEllipse(sx - 6, sy - 15, 8, 10); g.fillEllipse(sx + 7, sy - 15, 8, 10);
    line(g, [[sx - 40, sy + 4], [sx - 12, sy - 2], [sx + 26, sy + 4], [sx + 34, sy - 8], [sx + 10, sy - 14]], 10, 0x2c6a24); line(g, [[sx - 40, sy + 2], [sx - 12, sy - 4], [sx + 26, sy + 2], [sx + 32, sy - 8]], 3, 0x8ae05a);
  },
  live(g, t) {
    // Fire under the still, the drip, bubbles in the jars, a green breath over it all.
    for (let i = 0; i < 5; i++) { const h = 12 + 7 * Math.sin(t * 8 + i * 1.7); poly(g, [[78 + i * 15, 396], [92 + i * 15, 396], [85 + i * 15 + Math.sin(t * 6 + i) * 3, 396 - h]], i % 2 ? 0xb8ff6a : 0x4ad83a, 0.9); }
    glow(g, 110, 388, 70, 0x6aff5a, 0.12 + 0.03 * Math.sin(t * 5));
    const d = (t * 0.55) % 1; g.fillStyle(0x8aff5a, 1); g.fillEllipse(328, 154 + d * d * 260, 5, 8); if (d > 0.94) { g.lineStyle(1.5, 0x8aff5a, 0.8); g.strokeEllipse(328, 412, 20, 5); }
    for (const [x, y] of [[440, 190], [520, 190], [492, 282], [546, 282]]) for (let k = 0; k < 3; k++) { const p = (t * 0.7 + k * 0.33 + x) % 1; g.fillStyle(0xffffff, 0.6 * (1 - p)); g.fillCircle(x - 6 + k * 6, y - 4 - p * 22, 1.8); }
    for (let i = 0; i < 6; i++) { const k = (t * 0.05 + i / 6) % 1; g.fillStyle(0x8aff8a, 0.05 * Math.sin(k * Math.PI)); g.fillCircle(100 + i * 86 + Math.sin(t * 0.4 + i) * 26, 400 - k * 260, 40 + k * 30); }
    // The snake's tongue.
    if (Math.sin(t * 2.4) > 0.7) line(g, [[539, 388], [530, 389], [525, 386]], 1.6, 0xff4a6a);
  },
};

// ── Silence: a black-and-white room with the sound taken out ─────────────

const SILENCE: Stall = {
  back(g) {
    wash(g, 0, 0, STALL_W, FLOOR, 0x101012, 0x2a2a2e);
    // Foam wedges, wall to wall.
    for (let row = 0; row < 8; row++) for (let i = 0; i < 11; i++) {
      const x = i * 56 + 2, y = row * 58 + 8, turned = (row + i) % 2 === 0;
      g.fillStyle(0x1a1a1d, 1); g.fillRect(x, y, 56, 56);
      for (let k = 0; k < 4; k++) { g.fillStyle(k % 2 ? 0x34343a : 0x3e3e45, 1); if (turned) g.fillRect(x + 3 + k * 13, y + 2, 7, 52); else g.fillRect(x + 2, y + 3 + k * 13, 52, 7); g.fillStyle(0x5a5a64, 0.55); if (turned) g.fillRect(x + 3 + k * 13, y + 2, 1.6, 52); else g.fillRect(x + 2, y + 3 + k * 13, 52, 1.6); }
    }
    wash(g, 0, FLOOR, STALL_W, H - FLOOR, 0x2c2c30, 0x08080a);
    // Checkerboard floor in hard perspective.
    for (let i = 0; i < 5; i++) for (let k = -6; k < 6; k++) if ((i + k) % 2 === 0) { const y1 = FLOOR + i * i * 7, y2 = FLOOR + (i + 1) * (i + 1) * 7, a = 1 + (y1 - FLOOR) / 95, b = 1 + (y2 - FLOOR) / 95; poly(g, [[inX(MID + k * 60 * a), y1], [inX(MID + (k + 1) * 60 * a), y1], [inX(MID + (k + 1) * 60 * b), y2], [inX(MID + k * 60 * b), y2]], 0xd8d8dc, 0.13); }
    // The boarded door. Something is behind it (see live).
    g.fillStyle(0x08080a, 1); g.fillRect(44, 170, 142, 300); g.fillStyle(0xd8d8dc, 1); g.fillRect(36, 162, 158, 8); g.fillRect(36, 162, 8, 308); g.fillRect(186, 162, 8, 308);
    // A clock with its hands taken off, and a horn with a cork in it.
    g.fillStyle(0xe8e8ec, 1); g.fillCircle(470, 200, 36); g.fillStyle(0x141416, 1); g.fillCircle(470, 200, 31); g.fillStyle(0xe8e8ec, 1); g.fillCircle(470, 200, 28);
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; line(g, [[470 + Math.cos(a) * 23, 200 + Math.sin(a) * 23], [470 + Math.cos(a) * 27, 200 + Math.sin(a) * 27]], k % 3 ? 1.5 : 3.5, 0x141416); }
    g.fillStyle(0x141416, 1); g.fillCircle(470, 200, 3.5);
    poly(g, [[548, 326], [566, 296], [596, 282], [596, 350], [568, 344]], 0xb8b8c0); poly(g, [[596, 280], [606, 276], [606, 356], [596, 352]], 0xf0f0f4); g.fillStyle(0x3a3a40, 1); g.fillEllipse(604, 316, 22, 56); g.fillStyle(0x141416, 1); g.fillCircle(604, 316, 14);
    drawRule(g, 536, 362, 80);
    // One line on the wall.
    g.lineStyle(2, 0xe8e8ec, 0.8); g.strokeCircle(400, 300, 17); g.lineBetween(388, 312, 412, 288); line(g, [[394, 294], [400, 294], [406, 288], [406, 312], [400, 306], [394, 306], [394, 294]], 2, 0xe8e8ec, 0.8);
  },
  front(g) {
    shadowUnder(g, MID, 536, 540);
    // A slab with nothing wrong with it.
    g.fillStyle(0xffffff, 1); g.fillRect(48, COUNTER_Y, 524, 5); g.fillStyle(0xd0d0d8, 1); g.fillRect(48, COUNTER_Y + 5, 524, 12); wash(g, 60, COUNTER_Y + 17, 500, 114, 0x9a9aa4, 0x3a3a42, 10);
    g.fillStyle(0x08080a, 1); g.fillRect(60, COUNTER_Y + 17, 500, 5); for (const x of [226, 393]) { g.fillStyle(0x26262c, 1); g.fillRect(x, COUNTER_Y + 22, 2, 108); }
    // Dagger, pistol, one round: squared up to the edge.
    poly(g, [[112, COUNTER_Y - 1], [172, COUNTER_Y - 7], [184, COUNTER_Y - 2], [172, COUNTER_Y + 2]], 0x2a2a30); line(g, [[116, COUNTER_Y - 2], [180, COUNTER_Y - 4]], 1.4, 0xffffff); g.fillStyle(0x0a0a0c, 1); g.fillRoundedRect(78, COUNTER_Y - 7, 34, 8, 3); g.fillRect(109, COUNTER_Y - 13, 5, 18);
    g.fillStyle(0x0c0c0e, 1); g.fillRect(446, COUNTER_Y - 23, 68, 13); g.fillRect(404, COUNTER_Y - 21, 44, 9); poly(g, [[494, COUNTER_Y - 12], [512, COUNTER_Y - 12], [522, COUNTER_Y], [502, COUNTER_Y]], 0x0c0c0e); g.lineStyle(2, 0x0c0c0e, 1); g.strokeCircle(488, COUNTER_Y - 7, 6); g.fillStyle(0x8a8a94, 1); g.fillRect(450, COUNTER_Y - 21, 58, 2);
    g.fillStyle(0xf0f0f4, 1); g.fillRoundedRect(540, COUNTER_Y - 15, 7, 15, { tl: 4, tr: 4, bl: 0, br: 0 }); g.fillStyle(0x8a8a94, 1); g.fillRect(540, COUNTER_Y - 5, 7, 2);
  },
  live(g, t) {
    // The bulb swings and takes its cone of light with it.
    const a = Math.sin(t * 0.9) * 0.1, bx = MID + Math.sin(a) * 120, by = 92 + Math.cos(a) * 34;
    line(g, [[MID, 60], [bx, by - 8]], 1.6, 0x0a0a0c);
    for (let k = 3; k >= 1; k--) poly(g, [[bx - 6, by], [bx + 6, by], [bx + a * 700 + 60 + k * 62, FLOOR + 30], [bx + a * 700 - 60 - k * 62, FLOOR + 30]], 0xffffff, 0.028);
    glow(g, bx, by, 46, 0xffffff, 0.35); g.fillStyle(0xffffff, 1); g.fillCircle(bx, by, 7); g.fillStyle(0x4a4a50, 1); g.fillRect(bx - 4, by - 14, 8, 8);
    // Behind the boards: eyes, open and shut, never the same pair twice.
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.17 + i * 0.29) % 1, turn = Math.floor(t * 0.17 + i * 0.29), ex = 70 + ((turn * 47 + i * 31) % 84), ey = 206 + ((turn * 61 + i * 53) % 200), o = Math.max(0, Math.min(1, Math.sin(k * Math.PI) * 2 - 0.4));
      if (o > 0) for (const d of [-1, 1]) { g.fillStyle(0xf0f0f4, 0.9); g.fillEllipse(ex + d * 7, ey, 8, 7 * o); g.fillStyle(0x08080a, 1); g.fillCircle(ex + d * 7, ey, 1.8 * o); }
    }
    for (const [y1, y2] of [[218, 200], [288, 304], [360, 342], [424, 438]]) { poly(g, [[30, y1], [200, y2], [200, y2 + 24], [30, y1 + 24]], 0x4a4a52); poly(g, [[30, y1], [200, y2], [200, y2 + 3], [30, y1 + 3]], 0x8a8a96); for (const [x, y] of [[40, y1 + 11], [190, y2 + 13]]) { g.fillStyle(0xe8e8ec, 1); g.fillCircle(x, y, 2.4); } }
  },
};
function drawRule(g: G, x: number, y: number, w: number): void { g.fillStyle(0xe8e8ec, 0.7); g.fillRect(x, y, w, 2); }

// ── Harvest: a field that should have been cut by now ────────────────────

const pumpkin = (g: G, x: number, y: number, s: number): void => {
  shadowUnder(g, x, y + 20 * s, 66 * s);
  for (const [dx, w, c] of [[-20, 30, 0x9a4410], [20, 30, 0x9a4410], [-11, 32, 0xc8601a], [11, 32, 0xc8601a], [0, 30, 0xe8802a]] as const) { g.fillStyle(c, 1); g.fillEllipse(x + dx * s, y, w * s, 42 * s); }
  g.fillStyle(0xffb860, 0.5); g.fillEllipse(x - 8 * s, y - 11 * s, 9 * s, 13 * s); line(g, [[x, y - 19 * s], [x + 3 * s, y - 28 * s], [x + 10 * s, y - 31 * s]], 5 * s, 0x4a6a2a);
};
const carved = (g: G, x: number, y: number, s: number, c: number, a: number): void => {
  for (const d of [-1, 1]) poly(g, [[x + d * 5 * s, y - 2 * s], [x + d * 16 * s, y - 9 * s], [x + d * 15 * s, y + 1 * s]], c, a);
  poly(g, [[x - 18 * s, y + 5 * s], [x - 9 * s, y + 8 * s], [x - 5 * s, y + 4 * s], [x, y + 9 * s], [x + 5 * s, y + 4 * s], [x + 9 * s, y + 8 * s], [x + 18 * s, y + 5 * s], [x + 9 * s, y + 15 * s], [x, y + 12 * s], [x - 9 * s, y + 15 * s]], c, a);
};

const HARVEST: Stall = {
  back(g) {
    wash(g, 0, 0, STALL_W, FLOOR, 0x1c0c30, 0xb8482a, 26);
    // The moon, too big and too close.
    glow(g, 440, 178, 150, 0xffc080, 0.2); g.fillStyle(0xf4c88a, 1); g.fillCircle(440, 178, 82); for (const [x, y, r] of [[414, 150, 16], [468, 196, 22], [430, 218, 11], [476, 142, 9], [396, 192, 8]]) { g.fillStyle(0xd89a5a, 0.55); g.fillCircle(x, y, r); }
    for (const [x, y, w] of [[90, 130, 190], [250, 178, 150], [560, 236, 170]]) { g.fillStyle(0x3a1638, 0.6); g.fillEllipse(x, y, w, 11); g.fillEllipse(x + 30, y + 8, w * 0.7, 8); }
    // A barn on the ridge and rows running to it.
    poly(g, [[0, 372], [140, 352], [330, 362], [500, 346], [620, 358], [620, 480], [0, 480]], 0x2a1220);
    poly(g, [[70, 354], [70, 314], [96, 290], [122, 314], [122, 352]], 0x140810); g.fillStyle(0xff9a4a, 0.9); g.fillRect(90, 326, 12, 12); line(g, [[90, 326], [102, 338]], 1.4, 0x140810); line(g, [[102, 326], [90, 338]], 1.4, 0x140810);
    wash(g, 0, FLOOR - 40, STALL_W, H - FLOOR + 40, 0x4a2a1a, 0x140a08); for (let i = -7; i <= 7; i++) seam(g, MID + i * 34, FLOOR - 40, MID + i * 104, H, 5, 0x26120c, 0.8);
    // The scarecrow that came before.
    line(g, [[176, 220], [176, 440]], 7, 0x3a2010); line(g, [[122, 268], [230, 262]], 6, 0x3a2010); poly(g, [[140, 256], [212, 253], [206, 336], [190, 322], [178, 344], [164, 324], [146, 338]], 0x5a3a5a); poly(g, [[140, 256], [212, 253], [211, 268], [141, 271]], 0x7a5278);
    for (const [x, d] of [[122, -1], [230, 1]]) for (let k = 0; k < 5; k++) line(g, [[x, 265], [x + d * (10 + k * 2), 254 + k * 6]], 2, 0xd8b05a);
    g.fillStyle(0xc8a068, 1); g.fillCircle(176, 228, 20); line(g, [[168, 220], [174, 228]], 2, 0x2a1408); line(g, [[174, 220], [168, 228]], 2, 0x2a1408); line(g, [[180, 220], [186, 228]], 2, 0x2a1408); line(g, [[186, 220], [180, 228]], 2, 0x2a1408); line(g, [[165, 236], [171, 240], [177, 236], [183, 240], [189, 236]], 1.8, 0x2a1408);
    poly(g, [[148, 214], [204, 210], [192, 206], [184, 180], [170, 184], [162, 209]], 0x241018);
  },
  front(g) {
    shadowUnder(g, MID, 540, 570);
    const r = dice(63);
    for (const [x, y, w, h] of [[46, 446, 176, 78], [398, 446, 176, 78], [224, 456, 172, 68]]) {
      wash(g, x, y, w, h, 0xd8a848, 0x7a5220, 7);
      for (let i = 0; i < 70; i++) { const px = x + r() * w, py = y + 4 + r() * (h - 8); line(g, [[px, py], [px + 8 + r() * 12, py + (r() - 0.5) * 5]], 1.3, r() > 0.5 ? 0xf4d47a : 0x6a4418, 0.75); }
      for (const k of [0.28, 0.72]) line(g, [[x + w * k, y], [x + w * k, y + h]], 3, 0x3a2010);
      for (let i = 0; i < 14; i++) { const px = x + r() * w; line(g, [[px, y + 2], [px + (r() - 0.5) * 10, y - 7]], 1.4, 0xe8c060); }
    }
    drawPlank(g, 34, COUNTER_Y, 552, 20, { seed: 77 }); g.fillStyle(0x000000, 0.4); g.fillRect(40, COUNTER_Y + 20, 540, 8); for (const x of [84, 536]) { wash(g, x - 8, COUNTER_Y + 20, 16, 30, 0x5a3418, 0x241008, 4); }
    pumpkin(g, 98, COUNTER_Y - 18, 0.95); pumpkin(g, 534, COUNTER_Y - 14, 0.75); pumpkin(g, 590, 548, 1.15);
    // Scythe leaning on the counter; a bowl of seed; the ledger, a notch per head.
    line(g, [[446, 560], [494, 330]], 7, 0x3a2010); line(g, [[446, 560], [494, 330]], 2.5, 0x8a5a30); poly(g, [[496, 330], [470, 312], [420, 306], [372, 326], [424, 318], [466, 326], [490, 342]], 0xb8c4d0); line(g, [[372, 326], [420, 306], [470, 312]], 1.6, 0xf4faff);
    g.fillStyle(0x4a2814, 1); g.slice(172, COUNTER_Y - 8, 24, 0, Math.PI, false); g.fillPath(); g.fillStyle(0xe8c060, 1); g.fillEllipse(172, COUNTER_Y - 8, 46, 10); for (let i = 0; i < 12; i++) { g.fillStyle(i % 2 ? 0xa8762a : 0xf4dc9a, 1); g.fillCircle(154 + r() * 36, COUNTER_Y - 11 + r() * 5, 2); }
  },
  live(g, t) {
    // Corn, both sides, moving the way the wind does.
    for (let i = 0; i < 12; i++) {
      const x = i < 6 ? 8 + i * 13 : 548 + (i - 6) * 13, h = 178 + ((i * 53) % 46), sway = Math.sin(t * 1.3 + i * 0.6) * 7, y0 = 474 + (i % 3) * 8, tip: [number, number] = [x + sway, y0 - h];
      line(g, [[x, y0], [x + sway * 0.4, y0 - h * 0.5], tip], 4, 0x4a4a1c);
      for (let k = 1; k < 5; k++) { const p = k / 5, lx = x + sway * p, ly = y0 - h * p, d = k % 2 ? 1 : -1; poly(g, [[lx, ly], [lx + d * 16, ly - 16], [lx + d * 30, ly - 4 + sway * 0.5], [lx + d * 15, ly - 9]], k % 2 ? 0x6a6a24 : 0x54541e); }
      g.fillStyle(0xd8a030, 1); g.fillEllipse(x + sway * 0.55 + 5, y0 - h * 0.58, 9, 24); line(g, [tip, [tip[0] - 5, tip[1] - 13]], 2, 0xc8a050); line(g, [tip, [tip[0] + 5, tip[1] - 14]], 2, 0xc8a050);
    }
    // Fuel burning purple inside the heads.
    const f = 0.75 + 0.2 * Math.sin(t * 7) + 0.05 * Math.sin(t * 19);
    for (const [x, y, s] of [[98, COUNTER_Y - 18, 0.95], [534, COUNTER_Y - 14, 0.75], [590, 548, 1.15]]) { glow(g, x, y, 46 * s, 0xa050ff, 0.18 * f); carved(g, x, y, s, 0xd8a0ff, f); }
    // Crows over the moon.
    for (let i = 0; i < 4; i++) { const k = (t * 0.035 + i * 0.24) % 1, x = -30 + k * 680, y = 150 + i * 17 + Math.sin(t + i * 2) * 8, w = Math.sin(t * 7 + i * 2) * 6; line(g, [[x - 11, y - w], [x, y], [x + 11, y - w]], 2.6, 0x140810); }
    // Scarecrow's eyes, now and then.
    if (Math.sin(t * 0.5) > 0.86) { g.fillStyle(0xc070ff, 0.9); g.fillCircle(171, 224, 2.6); g.fillCircle(183, 224, 2.6); }
  },
};

// ── Depths: the end of a pier, over water that does not stop ─────────────

/** A fish hung by its tail. */
const hung = (g: G, x: number, y: number, s: number, c: number): void => {
  line(g, [[x, y - 24 * s], [x, y]], 1.6, 0xc8b890);
  poly(g, [[x, y + 2], [x - 13 * s, y - 9 * s], [x - 4 * s, y + 8 * s], [x + 4 * s, y + 8 * s], [x + 13 * s, y - 9 * s]], mix(c, 0x0a1420, 0.35));
  g.fillStyle(mix(c, 0x0a1420, 0.4), 1); g.fillEllipse(x, y + 38 * s, 27 * s, 70 * s); g.fillStyle(c, 1); g.fillEllipse(x + 2 * s, y + 38 * s, 22 * s, 64 * s);
  g.fillStyle(mix(c, 0xffffff, 0.55), 0.8); g.fillEllipse(x + 6 * s, y + 38 * s, 8 * s, 50 * s);
  for (let k = 0; k < 4; k++) { g.lineStyle(1.2, mix(c, 0x0a1420, 0.5), 0.7); g.beginPath(); g.arc(x, y + (20 + k * 9) * s, 8 * s, 0.4, 2.7); g.strokePath(); }
  poly(g, [[x - 10 * s, y + 30 * s], [x - 21 * s, y + 42 * s], [x - 10 * s, y + 46 * s]], mix(c, 0x0a1420, 0.3));
  g.fillStyle(0xf4f8ff, 1); g.fillCircle(x + 3 * s, y + 60 * s, 4 * s); g.fillStyle(0x0a1018, 1); g.fillCircle(x + 3 * s, y + 60 * s, 2 * s);
};
const crab = (g: G, x: number, y: number, s: number, up: number): void => {
  for (const d of [-1, 1]) { for (let k = 0; k < 3; k++) line(g, [[x + d * 10 * s, y], [x + d * (20 + k * 3) * s, y - (5 - k * 3) * s], [x + d * (23 + k * 3) * s, y + 7 * s]], 2.4 * s, 0x9a3020); line(g, [[x + d * 11 * s, y - 4 * s], [x + d * 21 * s, y - (12 + up) * s]], 3.4 * s, 0xb83c26); g.fillStyle(0xe8603c, 1); g.fillCircle(x + d * 22 * s, y - (17 + up) * s, 6.5 * s); poly(g, [[x + d * 22 * s, y - (17 + up) * s], [x + d * 18 * s, y - (26 + up) * s], [x + d * 26 * s, y - (26 + up) * s]], 0x2a1a14); }
  g.fillStyle(0x9a3020, 1); g.fillEllipse(x, y, 34 * s, 22 * s); g.fillStyle(0xd8553a, 1); g.fillEllipse(x, y - 2 * s, 31 * s, 17 * s); g.fillStyle(0xffa080, 0.6); g.fillEllipse(x - 5 * s, y - 6 * s, 13 * s, 5 * s);
  for (const d of [-1, 1]) { line(g, [[x + d * 5 * s, y - 8 * s], [x + d * 6 * s, y - 14 * s]], 2 * s, 0xb83c26); g.fillStyle(0xffffff, 1); g.fillCircle(x + d * 6 * s, y - 16 * s, 3.6 * s); g.fillStyle(0x0a1018, 1); g.fillCircle(x + d * 6 * s, y - 16 * s, 1.8 * s); }
};

const DEPTHS: Stall = {
  back(g) {
    wash(g, 0, 0, STALL_W, 300, 0x0a1630, 0x3a6a8a, 24);
    const r = dice(91);
    for (let i = 0; i < 60; i++) { g.fillStyle(0xffffff, 0.2 + r() * 0.5); g.fillCircle(4 + r() * (STALL_W - 8), 40 + r() * 170, 0.6 + r()); }
    glow(g, 500, 176, 110, 0xd8f0ff, 0.16); g.fillStyle(0xe8f4ff, 1); g.fillCircle(500, 176, 34); g.fillStyle(0xb8d0e4, 0.6); g.fillCircle(490, 168, 8); g.fillCircle(512, 186, 6);
    for (const [x, y, w] of [[130, 146, 210], [370, 220, 170], [500, 250, 190]]) { g.fillStyle(0x6a90b0, 0.22); g.fillEllipse(x, y, w, 12); g.fillEllipse(x + 20, y + 7, w * 0.6, 8); }
    // A headland and its light.
    poly(g, [[0, 300], [0, 262], [60, 250], [118, 270], [164, 300]], 0x0c1a2c); poly(g, [[62, 252], [66, 190], [82, 190], [86, 256]], 0xc8ccd4); g.fillStyle(0xb8402c, 1); g.fillRect(65, 206, 19, 12); g.fillRect(63, 230, 22, 12); g.fillStyle(0x1a2030, 1); g.fillRect(62, 176, 24, 14); poly(g, [[60, 176], [74, 162], [88, 176]], 0xb8402c);
    // The sea: bands going down into nothing.
    wash(g, 0, 300, STALL_W, H - 300, 0x2a6a88, 0x020812, 26);
    for (let i = 0; i < 46; i++) { const y = 306 + r() * 120, w = 14 + r() * 44, x = 24 + r() * (STALL_W - 48 - w); g.fillStyle(0xbfe8ff, 0.08 + r() * 0.14); g.fillRoundedRect(x, y, w, 2, 1); }
    for (let i = 0; i < 9; i++) { g.fillStyle(0xe8f4ff, 0.22 - i * 0.02); g.fillEllipse(500, 306 + i * 11, 76 - i * 5, 3); }
    // The pier: posts, then planks running at us.
    for (const x of [88, 206, 414, 532]) { wash(g, x - 11, 330, 22, 160, 0x4a3a2c, 0x120c0a, 8); g.fillStyle(0x6a5644, 1); g.fillEllipse(x, 330, 22, 8); g.fillStyle(0x3a6a4a, 0.6); g.fillRect(x - 11, 418, 22, 12); for (let k = 0; k < 4; k++) { g.lineStyle(3, k % 2 ? 0xd8c08a : 0xa88a5a, 1); g.lineBetween(x - 12, 352 + k * 5, x + 12, 350 + k * 5); } }
    line(g, [[88, 356], [147, 382], [206, 356]], 3, 0xb89a68); line(g, [[414, 356], [473, 382], [532, 356]], 3, 0xb89a68);
    poly(g, [[0, 452], [STALL_W, 452], [STALL_W, H], [0, H]], 0x2a1e16);
    for (let i = 0; i < 7; i++) { const y = 452 + i * i * 4.2 + i * 6, y2 = 452 + (i + 1) * (i + 1) * 4.2 + (i + 1) * 6; g.fillStyle(mix(0x6a5440, 0x2c2018, i / 7 + r() * 0.2), 1); g.fillRect(0, y, STALL_W, Math.min(H, y2) - y - 2); for (let k = 0; k < 8; k++) { const x = 10 + r() * (STALL_W - 90); line(g, [[x, y + 4 + r() * 6], [x + 30 + r() * 40, y + 4 + r() * 6]], 1, 0x1a120c, 0.5); } }
    // A drying frame with the morning's catch, and a rack of rods.
    line(g, [[30, 470], [30, 232]], 8, 0x4a3422); line(g, [[214, 470], [214, 232]], 8, 0x4a3422); line(g, [[18, 240], [228, 240]], 8, 0x5a4230); line(g, [[18, 238], [228, 238]], 2, 0x9a7a58);
    hung(g, 62, 268, 0.95, 0x8ab8d8); hung(g, 104, 268, 0.8, 0xd8a04a); hung(g, 146, 268, 1.15, 0x5a8a9a); hung(g, 188, 268, 0.72, 0xd86a8a);
    line(g, [[408, 300], [604, 300]], 6, 0x5a4230); line(g, [[408, 424], [604, 424]], 6, 0x5a4230);
    for (const [x, c, l] of [[430, 0x8a94a0, 196], [464, 0xc89a3a, 176], [500, 0x4a6ae0, 206], [536, 0x6a8a3a, 184], [574, 0x8a5a3a, 214]]) { line(g, [[x, 446], [x + 6, 446 - l]], 5, 0x120c0a); line(g, [[x, 446], [x + 6, 446 - l]], 3, c); line(g, [[x, 446], [x + 1, 408]], 6, 0x3a2618); g.fillStyle(0x2a2a30, 1); g.fillCircle(x + 7, 396, 8); g.fillStyle(0xc8ccd4, 1); g.fillCircle(x + 7, 396, 4.5); for (const k of [0.4, 0.65, 0.95]) { g.lineStyle(1.4, 0xe8ecf4, 1); g.strokeCircle(x + 6 * k + 3, 446 - l * k, 2.4); } }
  },
  front(g) {
    shadowUnder(g, MID, 540, 560);
    // An upturned boat for a counter, with a plank across the keel.
    poly(g, [[36, COUNTER_Y + 126], [20, COUNTER_Y + 64], [64, COUNTER_Y + 18], [556, COUNTER_Y + 18], [600, COUNTER_Y + 64], [584, COUNTER_Y + 126]], 0x16303e);
    for (let k = 0; k < 5; k++) { const y = COUNTER_Y + 20 + k * 21, i = Math.abs(k - 2) * 7; poly(g, [[36 + i * 0.6, y], [584 - i * 0.6, y], [590 - i * 0.6, y + 18], [30 + i * 0.6, y + 18]], [0x3f7a92, 0x366c84, 0x2f6076, 0x285468, 0x21485a][k]); line(g, [[38 + i * 0.6, y + 1], [582 - i * 0.6, y + 1]], 1.6, 0x8ac8dc, 0.5); for (let n = 0; n < 9; n++) { g.fillStyle(0x0e222c, 0.8); g.fillCircle(66 + n * 61, y + 9, 1.8); } }
    line(g, [[36, COUNTER_Y + 94], [584, COUNTER_Y + 94]], 5, 0xe8e0d0, 0.8);
    drawPlank(g, 30, COUNTER_Y, 560, 20, { seed: 31 });
    // Net over one end, floats and all.
    const net = (x: number, y: number): [number, number] => [30 + x * 21 + Math.sin(y * 1.2) * 4, COUNTER_Y + 2 + y * 17 + Math.sin(x * 1.4) * 5];
    for (let x = 0; x < 8; x++) for (let y = 0; y < 5 - Math.floor(x / 3); y++) { line(g, [net(x, y), net(x + 1, y + 1)], 1.4, 0xd8c8a0, 0.8); line(g, [net(x + 1, y), net(x, y + 1)], 1.4, 0xd8c8a0, 0.8); }
    for (const [x, y, c] of [[40, 88, 0xd84a2c], [104, 76, 0xf0c040], [172, 58, 0xd84a2c]]) { g.fillStyle(0x0a1018, 0.4); g.fillCircle(x + 1, COUNTER_Y + y + 2, 10); g.fillStyle(c, 1); g.fillCircle(x, COUNTER_Y + y, 9.5); g.fillStyle(0xffffff, 0.45); g.fillEllipse(x - 3, COUNTER_Y + y - 4, 6, 4); }
    // A tackle tin, hooks in cork, a knife; a bucket at the foot of it.
    wash(g, 430, COUNTER_Y - 24, 66, 24, 0xc84a3a, 0x6a1c18, 5); g.fillStyle(0x2a0e0c, 1); g.fillRect(430, COUNTER_Y - 15, 66, 2); g.fillStyle(0xe8c878, 1); g.fillRect(458, COUNTER_Y - 18, 10, 7); line(g, [[448, COUNTER_Y - 24], [452, COUNTER_Y - 32], [474, COUNTER_Y - 32], [478, COUNTER_Y - 24]], 2.5, 0x4a4a52);
    g.fillStyle(0xb8864a, 1); g.fillEllipse(396, COUNTER_Y - 3, 34, 10); for (let k = 0; k < 4; k++) { const x = 384 + k * 8; g.lineStyle(1.6, 0xe0e8f0, 1); g.lineBetween(x + 3, COUNTER_Y - 4, x + 3, COUNTER_Y - 15); g.beginPath(); g.arc(x, COUNTER_Y - 15, 3, Math.PI, 0); g.strokePath(); }
    wash(g, 516, 520, 64, 56, 0x9aa4b0, 0x4a525c, 6); g.fillStyle(0x2a3038, 1); g.fillEllipse(548, 520, 64, 16); g.fillStyle(0x4a90b0, 1); g.fillEllipse(548, 521, 56, 11); poly(g, [[556, 518], [566, 496], [576, 490], [572, 502], [584, 504], [566, 516]], 0xd8a04a); g.lineStyle(2, 0xc8d0d8, 1); g.beginPath(); g.arc(548, 520, 33, 0.15, Math.PI - 0.15); g.strokePath();
  },
  live(g, t) {
    // The light goes round; the sea moves; something with a lamp goes by underneath.
    const a = Math.sin(t * 0.5), k = Math.max(0, Math.cos(t * 0.5));
    poly(g, [[74, 183], [inX(74 + a * 520), 110 - k * 14], [inX(74 + a * 520), 176 + k * 26]], 0xfff0c0, 0.1 + 0.06 * k); glow(g, 74, 183, 22, 0xfff0c0, 0.5);
    for (let i = 0; i < 16; i++) { const y = 312 + i * 8, w = 26 + ((i * 37) % 40), x = 30 + ((i * 131 + t * (6 + i)) % (STALL_W - 100)); g.fillStyle(0xd8f4ff, 0.16 * (0.6 + 0.4 * Math.sin(t * 1.5 + i))); g.fillRoundedRect(x, y, w, 2, 1); }
    const p = (t * 0.045) % 1, lx = 60 + p * 500, ly = 432 + Math.sin(t * 0.8) * 8, o = Math.min(1, p * 8, (1 - p) * 8);
    g.fillStyle(0x040c16, 0.55 * o); g.fillEllipse(lx - 34, ly + 4, 66, 20); poly(g, [[lx - 64, ly + 4], [lx - 84, ly - 7 + Math.sin(t * 5) * 4], [lx - 84, ly + 14 + Math.sin(t * 5) * 4]], 0x040c16, 0.55 * o); glow(g, lx + 8, ly - 6, 26, 0x8af0ff, 0.4 * o); g.fillStyle(0xe8ffff, o); g.fillCircle(lx + 8, ly - 6, 2.6);
    // A crab that lives on the counter.
    const c = Math.sin(t * 0.35) * 34, w = Math.max(0, Math.sin(t * 1.7)) * 5;
    crab(g, 262 + c, COUNTER_Y - 8, 0.8, w);
    // Drips off the catch.
    for (let i = 0; i < 4; i++) { const d = (t * 0.6 + i * 0.27) % 1; g.fillStyle(0xaee4ff, 0.8 * (1 - d)); g.fillEllipse([62, 104, 146, 188][i], [336, 324, 348, 320][i] + d * d * 110, 3, 6); }
  },
};

// ── Stone: a ring of standing stones, and what is cut into them ──────────

const RUNE_LIT = 0x5ae0c0;
/** A few strokes that look like they mean something. Every `i` is a different one. */
const RUNES: [number, number][][][] = [
  [[[0, -10], [0, 10]], [[0, -8], [7, -2]], [[0, -1], [7, 5]]],
  [[[-6, -10], [6, 0], [-6, 10]], [[-6, 0], [2, 0]]],
  [[[-6, 10], [-6, -6], [0, -10], [6, -6], [6, 10]], [[-6, 2], [6, 2]]],
  [[[0, -10], [7, 0], [0, 10], [-7, 0], [0, -10]], [[0, -4], [0, 4]]],
  [[[-7, -10], [7, 10]], [[7, -10], [-7, 10]], [[0, -10], [0, 10]]],
  [[[0, 10], [0, -10], [-7, -3]], [[0, -10], [7, -3]]],
];
export const strokeRune = (g: G, i: number, x: number, y: number, s: number, w: number, c: number, a = 1): void => {
  for (const s1 of RUNES[i % RUNES.length]) line(g, s1.map(([px, py]): [number, number] => [x + px * s, y + py * s]), w, c, a);
};
const MENHIRS: [x: number, y: number, w: number, h: number, rune: number][] = [[64, 456, 74, 236, 0], [158, 440, 56, 196, 1], [464, 440, 58, 204, 2], [556, 458, 78, 250, 3]];

const STONE: Stall = {
  back(g) {
    // A cavern, open to the sky through one long crack.
    wash(g, 0, 0, STALL_W, FLOOR, 0x0c1218, 0x24343a, 24);
    const r = dice(58);
    for (let i = 0; i < 34; i++) { const x = 26 + r() * (STALL_W - 90), y = 60 + r() * 330, s = 18 + r() * 34; poly(g, [[x, y], [x + s, y - s * 0.3], [Math.min(STALL_W, x + s * 1.5), y + s * 0.4], [x + s * 0.7, y + s * 0.8]], mix(0x1a262c, 0x3a4c52, r()), 0.55); }
    poly(g, [[254, 0], [286, 0], [300, 60], [340, 96], [366, 0], [392, 0], [352, 120], [312, 128], [280, 78]], 0x6ab0c8, 0.5);
    for (let k = 0; k < 4; k++) poly(g, [[286 - k * 4, 110], [340 + k * 6, 110], [404 + k * 26, FLOOR], [216 - k * 26, FLOOR]], 0xaef0ff, 0.035);
    for (let i = 0; i < 12; i++) { const x = 20 + i * 50 + r() * 14, l = 40 + r() * 70; if (x > 230 && x < 390) continue; poly(g, [[Math.max(0, x - 15), 48], [Math.min(STALL_W, x + 15), 48], [x + 2, 48 + l]], 0x141e24); line(g, [[x - 6, 50], [x + 1, 44 + l]], 1.5, 0x5a7078, 0.6); }
    // Hands and hunts, painted on the wall.
    for (const [x, y] of [[226, 300], [398, 286], [246, 262]]) { g.fillStyle(0xc86a3a, 0.4); g.fillCircle(x, y, 9); for (let k = 0; k < 5; k++) { const a = -2.5 + k * 0.42; line(g, [[x, y], [x + Math.cos(a) * 18, y + Math.sin(a) * 18]], 4.5, 0xc86a3a, 0.4); } }
    line(g, [[384, 336], [396, 328], [414, 330], [420, 322]], 3, 0xc86a3a, 0.5); for (const x of [388, 394, 408, 413]) line(g, [[x, 330], [x - 1, 344]], 2, 0xc86a3a, 0.5);
    wash(g, 0, FLOOR - 32, STALL_W, H - FLOOR + 32, 0x2c3a38, 0x080c0e, 16);
    // The circle cut into the floor.
    for (const [w, h, a] of [[520, 104, 0.5], [420, 80, 0.7], [250, 46, 0.5]]) { g.lineStyle(3, 0x0a1012, 1); g.strokeEllipse(MID, 486, w, h); g.lineStyle(1.4, RUNE_LIT, a * 0.5); g.strokeEllipse(MID, 485, w, h); }
    // The stones themselves.
    for (const [x, y, w, h, i] of MENHIRS) {
      g.fillStyle(0x000000, 0.4); g.fillEllipse(x, y + 2, Math.min(w * 1.4, x * 2), 18);
      poly(g, [[x - w / 2, y], [x - w * 0.42, y - h * 0.8], [x - w * 0.12, y - h], [x + w * 0.32, y - h * 0.92], [x + w / 2, y - h * 0.4], [x + w * 0.46, y]], 0x4a585c);
      poly(g, [[x - w / 2, y], [x - w * 0.42, y - h * 0.8], [x - w * 0.12, y - h], [x - w * 0.18, y - h * 0.5], [x - w * 0.28, y]], 0x74868a); poly(g, [[x + w * 0.2, y], [x + w * 0.26, y - h * 0.6], [x + w * 0.32, y - h * 0.92], [x + w / 2, y - h * 0.4], [x + w * 0.46, y]], 0x323e42);
      for (let k = 0; k < 9; k++) { const px = x - w * 0.36 + r() * w * 0.7, py = y - r() * h * 0.75; line(g, [[px, py], [px + 5, py + 7], [px + 3, py + 13]], 1.2, 0x1c2628, 0.7); }
      g.fillStyle(0x4a7a44, 0.75); g.fillEllipse(x - w * 0.1, y - 3, w * 0.8, 10); g.fillEllipse(x - w * 0.3, y - h * 0.78, w * 0.3, 7);
      strokeRune(g, i, x, y - h * 0.56, 1.7, 7, 0x141c1e); strokeRune(g, i + 2, x - 2, y - h * 0.25, 1, 4, 0x141c1e);
    }
    // Bones and feathers on a cord between the middle two.
    line(g, [[182, 262], [MID - 60, 292], [MID, 298], [MID + 60, 292], [440, 258]], 2, 0xb8a888);
    for (const [x, y, c] of [[206, 270, 0xe8e0cc], [236, 283, 0xd84a3a], [386, 282, 0x5ae0c0], [414, 270, 0xe8e0cc]]) { line(g, [[x, y], [x, y + 12]], 1.2, 0xb8a888); poly(g, [[x, y + 10], [x - 5, y + 24], [x, y + 38], [x + 5, y + 24]], c, 0.9); line(g, [[x, y + 12], [x, y + 36]], 1, 0x2a2420, 0.7); }
  },
  front(g) {
    shadowUnder(g, MID, 540, 560);
    // A capstone on two boulders, cut all the way round.
    for (const [x, w] of [[112, 118], [508, 118]]) { poly(g, [[x - w / 2, 538], [x - w * 0.46, 446], [x - w * 0.2, 424], [x + w * 0.3, 426], [x + w * 0.5, 456], [x + w * 0.46, 538]], 0x3e4c50); poly(g, [[x - w / 2, 538], [x - w * 0.46, 446], [x - w * 0.2, 424], [x - w * 0.12, 470], [x - w * 0.26, 538]], 0x62747a); g.fillStyle(0x4a7a44, 0.8); g.fillEllipse(x, 536, w * 0.94, 12); }
    poly(g, [[22, COUNTER_Y + 12], [48, COUNTER_Y], [566, COUNTER_Y - 2], [600, COUNTER_Y + 10], [590, COUNTER_Y + 48], [540, COUNTER_Y + 58], [70, COUNTER_Y + 56], [28, COUNTER_Y + 44]], 0x46565a);
    poly(g, [[22, COUNTER_Y + 12], [48, COUNTER_Y], [566, COUNTER_Y - 2], [600, COUNTER_Y + 10], [560, COUNTER_Y + 17], [60, COUNTER_Y + 17]], 0x8a9ca0); line(g, [[60, COUNTER_Y + 18], [560, COUNTER_Y + 18]], 2, 0x1c2628);
    const r = dice(7); for (let i = 0; i < 22; i++) { const x = 40 + r() * 530, y = COUNTER_Y + 24 + r() * 26; line(g, [[x, y], [x + 7, y + 3], [x + 10, y + 9]], 1.2, 0x1c2628, 0.6); }
    for (let i = 0; i < 9; i++) strokeRune(g, i, 94 + i * 54, COUNTER_Y + 37, 1.05, 4.5, 0x141c1e);
    // Paint in shells, a hand drum, a geode split open, a pick with its brace.
    for (const [x, c] of [[86, 0xd8603a], [118, 0xe8e0cc], [150, 0x3ab8a0]]) { g.fillStyle(0xd8ccb8, 1); g.fillEllipse(x, COUNTER_Y + 1, 28, 13); g.fillStyle(0x8a7a64, 1); g.fillEllipse(x, COUNTER_Y - 1, 24, 9); g.fillStyle(c, 1); g.fillEllipse(x, COUNTER_Y - 1, 18, 6); }
    wash(g, 186, COUNTER_Y - 26, 54, 28, 0x9a5a34, 0x4a2414, 6); g.fillStyle(0xe8d8b8, 1); g.fillEllipse(213, COUNTER_Y - 26, 56, 15); g.lineStyle(2, 0x6a3a1c, 1); g.strokeEllipse(213, COUNTER_Y - 26, 56, 15); for (let k = 0; k < 5; k++) line(g, [[188 + k * 10, COUNTER_Y - 20], [193 + k * 10, COUNTER_Y], [198 + k * 10, COUNTER_Y - 20]], 1.4, 0xe8d8b8);
    g.fillStyle(0x5a666a, 1); g.fillCircle(426, COUNTER_Y - 13, 21); g.fillStyle(0x7a4ad0, 1); g.fillEllipse(429, COUNTER_Y - 13, 28, 32); g.fillStyle(0x2a1450, 1); g.fillEllipse(431, COUNTER_Y - 12, 17, 21); for (let k = 0; k < 9; k++) { const a = k * 0.7; poly(g, [[430 + Math.cos(a) * 13, COUNTER_Y - 13 + Math.sin(a) * 15], [430 + Math.cos(a + 0.5) * 13, COUNTER_Y - 13 + Math.sin(a + 0.5) * 15], [431 + Math.cos(a + 0.25) * 5, COUNTER_Y - 12 + Math.sin(a + 0.25) * 6]], k % 2 ? 0xd8b8ff : 0xa878f0); }
    line(g, [[484, COUNTER_Y + 2], [554, COUNTER_Y - 40]], 8, 0x3a2414); line(g, [[484, COUNTER_Y + 1], [554, COUNTER_Y - 41]], 3, 0x9a6a3c); poly(g, [[520, COUNTER_Y - 56], [544, COUNTER_Y - 48], [562, COUNTER_Y - 30], [576, COUNTER_Y - 2], [566, COUNTER_Y - 14], [548, COUNTER_Y - 30]], 0xb8c8cc); for (const k of [0.25, 0.42]) { const x = 484 + 70 * k, y = COUNTER_Y + 2 - 42 * k; g.fillStyle(0x5ae0c0, 1); g.fillCircle(x, y, 4); g.lineStyle(2, 0x141c1e, 1); g.strokeCircle(x, y, 5.5); }
  },
  live(g, t) {
    // The runes breathe in turn, round the circle.
    for (const [n, [x, y, , h, i]] of MENHIRS.entries()) { const k = 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.9 - n * 1.1)); glow(g, x, y - h * 0.56, 44, RUNE_LIT, 0.22 * k); strokeRune(g, i, x, y - h * 0.56, 1.7, 3.4, RUNE_LIT, k); strokeRune(g, i + 2, x - 2, y - h * 0.25, 1, 2, RUNE_LIT, k * 0.8); strokeRune(g, i, x, y - h * 0.56, 1.7, 1.2, 0xffffff, k * k); }
    for (let i = 0; i < 9; i++) strokeRune(g, i, 94 + i * 54, COUNTER_Y + 37, 1.05, 2.2, RUNE_LIT, 0.25 + 0.75 * Math.max(0, Math.sin(t * 1.6 - i * 0.55)));
    // Pebbles that will not lie down.
    for (let i = 0; i < 9; i++) { const a = t * 0.32 + i * 0.698, x = MID + Math.cos(a) * 224, y = 440 + Math.sin(a) * 34 - 26 - 12 * Math.sin(t * 1.2 + i * 2), s = 5 + (i % 3) * 2.4; poly(g, [[x - s, y], [x - s * 0.3, y - s], [x + s, y - s * 0.4], [x + s * 0.7, y + s * 0.8], [x - s * 0.5, y + s * 0.7]], 0x6a7c80); line(g, [[x - s * 0.8, y - 1], [x - s * 0.2, y - s * 0.8], [x + s * 0.7, y - s * 0.4]], 1.2, 0xb8d0d4); }
    // Smoke off the drum, dust in the shaft of light.
    for (let i = 0; i < 14; i++) { const k = (t * 0.04 + i / 14) % 1; g.fillStyle(0xd8ffff, 0.5 * Math.sin(k * Math.PI)); g.fillCircle(248 + ((i * 47) % 130) + Math.sin(t * 0.5 + i) * 10, 130 + k * 290, 1.3); }
  },
};

// ── Life: a greenhouse, everything in it growing ─────────────────────────

const PANE = 0xa8e4d8, IRON = 0x24483c;
/** A big jungle leaf: stalk at (x, y), pointing along `a`. */
const frond = (g: G, x: number, y: number, l: number, a: number, c: number, fat = 0.3): void => {
  const p = (d: number, s: number): [number, number] => [x + Math.cos(a) * d * l - Math.sin(a) * s * l, y + Math.sin(a) * d * l + Math.cos(a) * s * l];
  poly(g, [p(0, 0), p(0.22, fat * 0.72), p(0.5, fat), p(0.78, fat * 0.62), p(1, 0)], mix(c, 0x000000, 0.22));
  poly(g, [p(0, 0), p(0.22, -fat * 0.72), p(0.5, -fat), p(0.78, -fat * 0.62), p(1, 0)], c);
  line(g, [p(0, 0), p(1, 0)], Math.max(1.2, l * 0.03), mix(c, 0xffffff, 0.35), 0.8);
  for (const d of [0.25, 0.45, 0.65]) for (const s of [-1, 1]) line(g, [p(d, 0), p(d + 0.14, s * fat * 0.6)], 1, mix(c, 0xffffff, 0.3), 0.45);
};
const pot = (g: G, x: number, y: number, w: number, h: number, c = 0xb8623a): void => {
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + 2, w * 1.1, 10);
  poly(g, [[x - w * 0.42, y - h], [x + w * 0.42, y - h], [x + w * 0.32, y], [x - w * 0.32, y]], c); poly(g, [[x - w * 0.42, y - h], [x - w * 0.16, y - h], [x - w * 0.14, y], [x - w * 0.32, y]], mix(c, 0xffffff, 0.22));
  g.fillStyle(mix(c, 0x000000, 0.15), 1); g.fillRoundedRect(x - w / 2, y - h - 7, w, 11, 3); g.fillStyle(mix(c, 0xffffff, 0.3), 1); g.fillRect(x - w / 2 + 3, y - h - 6, w - 6, 2.5);
  g.fillStyle(0x3a2416, 1); g.fillEllipse(x, y - h - 6, w * 0.82, 6);
};
const bloom = (g: G, x: number, y: number, r: number, c: number, spin = 0): void => {
  for (let i = 0; i < 6; i++) { const a = spin + i * 1.047; g.fillStyle(i % 2 ? c : mix(c, 0xffffff, 0.2), 1); g.fillCircle(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.46); }
  g.fillStyle(0xffe07a, 1); g.fillCircle(x, y, r * 0.38); g.fillStyle(0xb87a1a, 0.7); g.fillCircle(x + r * 0.08, y + r * 0.1, r * 0.16);
};
/** Pots hung from the ribs: x, how low, and the flower's colour. */
const HUNG: [number, number, number][] = [[92, 196, 0xff8ab0], [212, 158, 0xffd25a], [412, 162, 0xb79cff], [530, 200, 0xff9a5a]];

const LIFE: Stall = {
  back(g) {
    // Morning outside: sky, hills and a line of trees, seen through the panes.
    wash(g, 0, 0, STALL_W, 300, 0x5ab4d8, 0xe4f6d0, 26);
    glow(g, 470, 120, 120, 0xfff4c0, 0.5); g.fillStyle(0xfffbe0, 1); g.fillCircle(470, 120, 20);
    const r = dice(77);
    poly(g, [[0, 262], [90, 226], [200, 252], [330, 214], [450, 250], [560, 224], [STALL_W, 244], [STALL_W, 330], [0, 330]], 0x8cc890); poly(g, [[0, 292], [140, 270], [300, 290], [470, 266], [STALL_W, 288], [STALL_W, 400], [0, 400]], 0x5aa868); wash(g, 0, 318, STALL_W, 82, 0x5aa868, 0x3a7a4c, 8);
    for (let i = 0; i < 26; i++) { const x = 22 + r() * (STALL_W - 44), y = 292 + r() * 22; g.fillStyle(mix(0x3a8a50, 0x6ab868, r()), 1); g.fillCircle(x, y, 9 + r() * 12); }
    // Ribs of an arched glass roof, and the wall panes under it.
    for (let k = 0; k <= 6; k++) { const a = Math.PI + (k / 6) * Math.PI; line(g, [[MID, 236], [MID + Math.cos(a) * 300, 236 + Math.sin(a) * 214]], 4, IRON, 0.85); }
    for (const q of [1, 0.66, 0.34]) { const pts: [number, number][] = []; for (let k = 0; k <= 24; k++) { const a = Math.PI + (k / 24) * Math.PI; pts.push([MID + Math.cos(a) * 304 * q, 236 + Math.sin(a) * 216 * q]); } line(g, pts, q === 1 ? 10 : 4, IRON); if (q === 1) line(g, pts.map(([x, y]): [number, number] => [x, y - 3]), 2, 0x6aa890, 0.8); }
    poly(g, [[0, 0], [STALL_W, 0], [STALL_W, 236], [614, 236], [598, 160], [548, 92], [470, 42], [390, 22], [310, 18], [230, 22], [150, 42], [72, 92], [22, 160], [6, 236], [0, 236]], 0x12281f);
    for (let k = 0; k <= 8; k++) { const x = 4 + k * 76.5; g.fillStyle(IRON, 1); g.fillRect(x - 3, 236, 6, 176); g.fillStyle(0x6aa890, 0.7); g.fillRect(x - 3, 236, 1.6, 176); }
    for (const y of [236, 320]) { g.fillStyle(IRON, 1); g.fillRect(0, y - 4, STALL_W, 8); g.fillStyle(0x6aa890, 0.7); g.fillRect(0, y - 4, STALL_W, 2); }
    for (let k = 0; k < 8; k++) for (const y of [244, 328]) { const x = 10 + k * 76.5; poly(g, [[x + 6, y + 60], [x + 34, y], [x + 46, y], [x + 18, y + 60]], 0xffffff, 0.16); if (r() > 0.5) { g.fillStyle(PANE, 0.18); g.fillRect(x, y, 66, 72); } }
    // Low brick wall, tiled floor, and moss where the two meet.
    wash(g, 0, 398, STALL_W, FLOOR - 398, 0x9a5a40, 0x5a2e22, 6); for (let row = 0; row < 5; row++) for (let i = 0; i < 14; i++) { const x = inX(i * 48 - (row % 2) * 24), e = inX(i * 48 - (row % 2) * 24 + 46); if (e - x > 4) { g.fillStyle(mix(0xb06a4a, 0x7a4030, r()), 1); g.fillRect(x, 400 + row * 14, e - x, 12); } }
    wash(g, 0, FLOOR, STALL_W, H - FLOOR, 0xb8b49a, 0x5a6450, 12);
    for (let i = 0; i < 9; i++) seam(g, MID + (i - 4) * 74, FLOOR, MID + (i - 4) * 130, H, 2, 0x4a5444, 0.7); for (const y of [490, 518, 556, 604]) line(g, [[0, y], [STALL_W, y]], 2, 0x4a5444, 0.6);
    for (let i = 0; i < 40; i++) { g.fillStyle(mix(0x3a7a44, 0x7ac060, r()), 0.85); g.fillEllipse(14 + r() * (STALL_W - 28), FLOOR + 2 + r() * 5, 14 + r() * 16, 5 + r() * 5); }
    // Banks of leaves either side, darkest at the back.
    for (const s of [-1, 1]) for (const [d, y, l, a, c] of [[248, 470, 150, 1.35, 0x1f6a3c], [276, 462, 180, 1.62, 0x27794a], [206, 474, 118, 1.15, 0x2c8a4c], [286, 474, 128, 1.2, 0x3aa05a], [238, 476, 108, 1.75, 0x48b464], [178, 478, 78, 1.3, 0x5ac46a]] as const) frond(g, MID + s * d, y, l, -Math.PI / 2 + s * (1.57 - a) * 0.9, c, 0.27);
    for (const [x, y, q, c] of [[52, 372, 17, 0xff6a8a], [116, 412, 13, 0xffffff], [566, 380, 18, 0xffb03a], [496, 416, 13, 0xff8ad8], [34, 430, 11, 0xffd25a], [588, 432, 12, 0xffffff]]) bloom(g, x, y, q, c, x);
    // Vines round the arch.
    for (const s of [-1, 1]) { const pts: [number, number][] = []; for (let k = 0; k <= 18; k++) { const a = -Math.PI / 2 + s * (0.25 + (k / 18) * 1.3), w = Math.sin(k * 1.9) * 7; pts.push([MID + Math.cos(a) * (296 + w), 236 + Math.sin(a) * (208 + w)]); } line(g, pts, 5, 0x2a6a3a); pts.forEach(([x, y], k) => { frond(g, x, y, 24 + (k % 3) * 5, k * 2.3, k % 2 ? 0x4ab05a : 0x7acc62, 0.34); if (k % 5 === 2) bloom(g, x, y + 5, 8, 0xffffff, k); }); }
  },
  front(g) {
    shadowUnder(g, MID, 540, 570);
    // A potting bench: planks on crates, seedlings pushing through the slats.
    for (const x of [92, 528]) { wash(g, x - 56, 440, 112, 98, 0xa87a4a, 0x5a3a20, 6); for (let k = 0; k < 4; k++) { g.fillStyle(0x3a2412, 0.85); g.fillRect(x - 56, 462 + k * 22, 112, 3); } for (const d of [-50, 42]) { g.fillStyle(0xc89a62, 1); g.fillRect(x + d, 440, 9, 98); } }
    for (let i = 0; i < 6; i++) { frond(g, 60 + i * 14, 476, 26 + (i % 3) * 8, -2.2 + i * 0.26, i % 2 ? 0x5ac46a : 0x3aa05a, 0.32); frond(g, 492 + i * 14, 476, 26 + ((i + 1) % 3) * 8, -2.2 + i * 0.26, i % 2 ? 0x3aa05a : 0x7acc62, 0.32); }
    drawPlank(g, 28, COUNTER_Y, 564, 18, { seed: 21 }); wash(g, 34, COUNTER_Y + 18, 552, 30, 0x8a5e34, 0x4a2e18, 6);
    // Moss and small flowers over the edge.
    const r = dice(9);
    for (let i = 0; i < 46; i++) { const x = 40 + r() * 540, l = 5 + r() * 18; g.fillStyle(mix(0x3a8a44, 0x8ad462, r()), 1); g.fillEllipse(x, COUNTER_Y + 17 + l * 0.35, 12 + r() * 14, l); } for (let i = 0; i < 13; i++) bloom(g, 56 + i * 42 + r() * 12, COUNTER_Y + 22 + r() * 9, 4.5, [0xffffff, 0xff9ac0, 0xffe07a][i % 3], i);
    // A row of pots, a tray of seeds, shears and a watering can.
    pot(g, 84, COUNTER_Y + 4, 46, 34); frond(g, 84, COUNTER_Y - 34, 46, -1.57, 0x4ab05a); frond(g, 84, COUNTER_Y - 32, 36, -2.4, 0x7acc62); frond(g, 84, COUNTER_Y - 32, 36, -0.75, 0x3aa05a); bloom(g, 84, COUNTER_Y - 78, 13, 0xff6a8a);
    pot(g, 140, COUNTER_Y + 4, 36, 26, 0x5a8ab0); frond(g, 140, COUNTER_Y - 26, 30, -2.1, 0x7acc62); frond(g, 140, COUNTER_Y - 26, 30, -1.05, 0x5ac46a);
    g.fillStyle(0x5a3a20, 1); g.fillRoundedRect(180, COUNTER_Y - 10, 82, 14, 3); for (const [k, c] of [0xff8a5a, 0x7ad46a, 0x5a9aff, 0xffd25a].entries()) { g.fillStyle(0x2e1c0e, 1); g.fillRect(184 + k * 19, COUNTER_Y - 9, 17, 8); for (let j = 0; j < 4; j++) { g.fillStyle(c, 1); g.fillEllipse(188 + k * 19 + j * 3.2, COUNTER_Y - 9 - (j % 2) * 2.5, 4.4, 5.4); } }
    line(g, [[404, COUNTER_Y + 4], [440, COUNTER_Y - 9]], 5, 0xc8d6de); line(g, [[404, COUNTER_Y - 8], [440, COUNTER_Y + 3]], 5, 0x94a8b4); g.lineStyle(4, 0xd84a3a, 1); g.strokeEllipse(396, COUNTER_Y - 10, 16, 11); g.strokeEllipse(396, COUNTER_Y + 4, 16, 9); g.fillStyle(0x4a5a64, 1); g.fillCircle(422, COUNTER_Y - 2, 3);
    wash(g, 490, COUNTER_Y - 44, 56, 48, 0x5ad0b0, 0x23806a, 8); g.fillStyle(0xa8f4e0, 1); g.fillEllipse(518, COUNTER_Y - 44, 56, 12); g.fillStyle(0x14483c, 1); g.fillEllipse(518, COUNTER_Y - 43, 44, 8); line(g, [[492, COUNTER_Y - 12], [462, COUNTER_Y - 36], [454, COUNTER_Y - 48]], 8, 0x2f9a80); poly(g, [[444, COUNTER_Y - 46], [462, COUNTER_Y - 58], [464, COUNTER_Y - 46], [450, COUNTER_Y - 38]], 0x5ad0b0); g.lineStyle(6, 0x2f9a80, 1); g.beginPath(); g.arc(546, COUNTER_Y - 22, 17, -1.4, 1.4); g.strokePath();
  },
  live(g, t) {
    // Baskets on chains, swinging a little.
    for (const [i, [x, y, c]] of HUNG.entries()) {
      const s = Math.sin(t * 0.8 + i * 1.7) * 5, bx = x + s;
      for (const d of [-16, 0, 16]) line(g, [[x, y - 74], [bx + d, y - 8]], 1.4, 0x1c3a30);
      for (const [a, l] of [[2.6, 34], [2.1, 40], [1.57, 32], [1.05, 40], [0.5, 34]]) frond(g, bx, y, l + Math.sin(t * 1.3 + a * 3 + i) * 2, a, a > 1.6 ? 0x5ac46a : 0x3aa05a, 0.26);
      g.fillStyle(0x7a4a2a, 1); g.fillEllipse(bx, y, 42, 22); g.fillStyle(0xa86a3c, 1); g.fillEllipse(bx - 4, y - 3, 30, 10);
      for (const [dx, dy] of [[-15, -9], [0, -14], [15, -8]]) bloom(g, bx + dx, y + dy, 8.5, c, t * 0.1 + dx);
    }
    // Sun through the panes, seeds adrift in it.
    for (let i = 0; i < 4; i++) { const x = 330 + i * 62; poly(g, [[x, 60], [x + 34, 66], [x - 150, 460], [x - 210, 460]].map(([a, b]): [number, number] => [inX(a), b]), 0xfff6c0, 0.05 + 0.018 * Math.sin(t * 0.7 + i * 1.6)); }
    for (let i = 0; i < 16; i++) { const k = (t * 0.035 + i / 16) % 1, x = 50 + ((i * 113) % 520) + Math.sin(t * 0.7 + i * 2) * 20, y = 120 + k * 280, a = 0.9 * Math.sin(k * Math.PI); line(g, [[x, y], [x + 1, y + 6]], 1, 0xffffff, a); for (let j = 0; j < 5; j++) line(g, [[x, y], [x - 5 + j * 2.5, y - 5 + Math.abs(j - 2)]], 0.9, 0xffffff, a); }
    // Two bees about their rounds, and one butterfly.
    for (const i of [0, 1]) { const a = t * (0.7 + i * 0.22) + i * 3, x = MID + Math.cos(a) * (190 + i * 40), y = 300 + Math.sin(a * 2.1) * 60, f = Math.sin(t * 50 + i) * 4; g.fillStyle(0xffffff, 0.7); g.fillEllipse(x - 3, y - 6, 7, 7 + f); g.fillEllipse(x + 3, y - 6, 7, 7 - f); g.fillStyle(0xffc82a, 1); g.fillEllipse(x, y, 14, 10); g.fillStyle(0x2a1a08, 1); g.fillRect(x - 3, y - 4.6, 2.4, 9.2); g.fillRect(x + 2, y - 4, 2.2, 8); }
    const bx = MID + Math.sin(t * 0.5) * 230, by = 210 + Math.sin(t * 1.3) * 36, w = Math.abs(Math.sin(t * 9)); for (const s of [-1, 1]) { g.fillStyle(0x7a9aff, 1); g.fillEllipse(bx + s * 7 * w, by - 3, 13 * w + 2, 13); g.fillStyle(0xffd2f0, 1); g.fillEllipse(bx + s * 6 * w, by + 6, 9 * w + 2, 9); } line(g, [[bx, by - 7], [bx, by + 9]], 2.4, 0x1c1a34);
  },
};

// ── Myth: the roots of the tree stories come off ─────────────────────────

const CONSTELLATIONS: [number, number][][] = [
  [[70, 150], [104, 126], [142, 140], [160, 176], [128, 200], [96, 184], [70, 150]],
  [[470, 120], [500, 148], [540, 138], [566, 168], [548, 204]],
  [[700, 150], [742, 124], [780, 156], [830, 140], [858, 186], [812, 214], [780, 156]],
  [[930, 250], [964, 214], [1004, 230], [1030, 190]],
];

const MYTH: Stall = {
  back(g) {
    wash(g, 0, 0, LAST_W, FLOOR + 20, 0x070518, 0x3a2470, 26);
    const r = dice(5);
    for (const [x, y, w, c] of [[212, 230, 420, 0x5a3cc8], [620, 180, 520, 0x2c58b8], [900, 320, 460, 0x7a3cb0]] as const) for (let k = 5; k >= 1; k--) { g.fillStyle(c, 0.035); g.fillEllipse(x, y, w * k / 5, 130 * k / 5); }
    for (let i = 0; i < 170; i++) { g.fillStyle(r() > 0.8 ? 0xffe8b0 : 0xffffff, 0.25 + r() * 0.6); g.fillCircle(r() * LAST_W, r() * 420, 0.5 + r() * 1.2); }
    // Floating islands, a long way off.
    for (const [x, y, s] of [[60, 320, 0.8], [720, 330, 1.2], [960, 390, 0.9]]) { poly(g, [[x - 54 * s, y], [x + 54 * s, y], [x + 24 * s, y + 28 * s], [x + 4 * s, y + 54 * s], [x - 20 * s, y + 30 * s]], 0x241848); g.fillStyle(0x4a3a90, 1); g.fillEllipse(x, y, 110 * s, 14 * s); poly(g, [[x - 14 * s, y - 2], [x + 6 * s, y - 2], [x + 4 * s, y - 34 * s], [x - 4 * s, y - 46 * s], [x - 12 * s, y - 34 * s]], 0x342662); g.fillStyle(0xffe08a, 0.9); g.fillRect(x - 6 * s, y - 24 * s, 4 * s, 7 * s); }
    // The tree: trunk behind the keeper, boughs out over both sides.
    const bark = 0x2a1a48, lit = 0x6a4cc0;
    poly(g, [[212, 482], [246, 390], [252, 270], [238, 180], [268, 120], [350, 120], [382, 180], [368, 270], [376, 390], [410, 482]], bark);
    for (const k of [-34, -14, 8, 30]) line(g, [[MID + k * 1.5, 476], [MID + k, 380], [MID + k * 0.8, 260], [MID + k * 1.2, 150]], 3, lit, 0.4);
    for (const [a, b, c, d] of [[262, 170, 150, 104], [262, 200, 104, 176], [356, 170, 470, 100], [360, 200, 520, 178], [300, 130, 270, 66], [330, 130, 370, 64]]) { line(g, [[a, b], [(a + c) / 2, (b + d) / 2 - 16], [c, d]], 15, bark); line(g, [[a, b - 3], [(a + c) / 2, (b + d) / 2 - 20], [c, d - 3]], 3, lit, 0.6); }
    for (let i = 0; i < 150; i++) { const a = r() * Math.PI, d = 70 + r() * 200, x = MID + Math.cos(a) * d * 1.05, y = 168 - Math.sin(a) * d * 0.52 + r() * 26; g.fillStyle([0x7a5cff, 0x5a8aff, 0xb08aff, 0x4a3cc0][i % 4], 0.6); g.fillEllipse(x, y, 20 + r() * 20, 12 + r() * 10); }
    for (let i = 0; i < 16; i++) { const a = 0.15 + (i / 15) * (Math.PI - 0.3), d = 90 + r() * 170; g.fillStyle(0xffe8a0, 1); fillStar(g, MID + Math.cos(a) * d * 1.05, 172 - Math.sin(a) * d * 0.5, 5 + r() * 3, 0xffe8a0, 0.95); }
    // Ground of cloud and pages.
    poly(g, [[0, 474], [LAST_W, 466], [LAST_W, H], [0, H]], 0x1a1040); for (let i = 0; i < 40; i++) { g.fillStyle(mix(0x4a3a90, 0x9a86e8, r()), 0.28); g.fillEllipse(100 + r() * (LAST_W - 100), 476 + r() * 60, 110 + r() * 90, 30 + r() * 22); }
    wash(g, 0, 548, LAST_W, H - 548, 0x2a1c5c, 0x0a0620, 8);
    for (const d of [-1, 1]) for (const [a, b] of [[60, 150], [96, 210]]) line(g, [[MID + d * 40, 440], [MID + d * a, 480], [MID + d * b, 500]], 14, bark);
  },
  front(g) {
    shadowUnder(g, MID, 546, 580);
    // The counter is the book, open, on two crescent feet.
    for (const d of [-1, 1]) { g.fillStyle(0xe8c060, 1); g.fillCircle(MID + d * 170, 500, 34); g.fillStyle(0x1e1348, 1); g.fillCircle(MID + d * 158, 490, 28); }
    poly(g, [[28, COUNTER_Y + 10], [MID, COUNTER_Y + 34], [592, COUNTER_Y + 10], [592, COUNTER_Y + 60], [MID, COUNTER_Y + 84], [28, COUNTER_Y + 60]], 0x3a1c78); line(g, [[28, COUNTER_Y + 60], [MID, COUNTER_Y + 84], [592, COUNTER_Y + 60]], 3, 0xe8c060);
    for (let k = 0; k < 6; k++) { const y = COUNTER_Y + 42 - k * 6; poly(g, [[40, y], [MID, y + 24], [580, y], [580, y + 5], [MID, y + 29], [40, y + 5]], k % 2 ? 0xd8ccb0 : 0xf4ecd8); }
    poly(g, [[40, COUNTER_Y + 10], [120, COUNTER_Y - 4], [220, COUNTER_Y + 2], [MID, COUNTER_Y + 22], [MID, COUNTER_Y + 34], [40, COUNTER_Y + 12]], 0xfaf4e4); poly(g, [[580, COUNTER_Y + 10], [500, COUNTER_Y - 4], [400, COUNTER_Y + 2], [MID, COUNTER_Y + 22], [MID, COUNTER_Y + 34], [580, COUNTER_Y + 12]], 0xefe6d0);
    for (let k = 0; k < 3; k++) for (const d of [-1, 1]) line(g, [[MID + d * 52, COUNTER_Y + 14 + k * 5], [MID + d * 150, COUNTER_Y + 2 + k * 4.5], [MID + d * 236, COUNTER_Y + 4 + k * 3]], 1.4, 0x6a5a88, 0.6);
    poly(g, [[MID - 7, COUNTER_Y + 28], [MID + 7, COUNTER_Y + 28], [MID + 9, COUNTER_Y + 112], [MID, COUNTER_Y + 100], [MID - 9, COUNTER_Y + 112]], 0xd84a6a);
    for (const [x, y] of [[96, 42], [178, 50], [442, 50], [524, 42]]) fillStar(g, x, COUNTER_Y + y, 7, 0xe8c060, 0.9);
    // A quill in ink made of night.
    g.fillStyle(0x140c34, 1); g.fillRoundedRect(506, COUNTER_Y - 22, 28, 22, 6); g.fillStyle(0x7a5cff, 1); g.fillEllipse(520, COUNTER_Y - 22, 22, 6); poly(g, [[518, COUNTER_Y - 22], [534, COUNTER_Y - 66], [560, COUNTER_Y - 92], [554, COUNTER_Y - 58], [530, COUNTER_Y - 34]], 0xf4ecff); line(g, [[518, COUNTER_Y - 20], [556, COUNTER_Y - 88]], 1.6, 0x9a86e8);
  },
  live(g, t) {
    // Constellations drawing themselves, one line at a time, and starting over.
    CONSTELLATIONS.forEach((c, i) => {
      const k = ((t * 0.09 + i * 0.27) % 1) * 1.5, n = c.length - 1, fade = k > 1.2 ? Math.max(0, 1 - (k - 1.2) / 0.3) : 1;
      for (let j = 0; j < n; j++) { const p = Math.max(0, Math.min(1, k * n - j)); if (p > 0) line(g, [c[j], [c[j][0] + (c[j + 1][0] - c[j][0]) * p, c[j][1] + (c[j + 1][1] - c[j][1]) * p]], 1.6, 0xc8b8ff, 0.75 * fade); }
      c.forEach(([x, y], j) => { const tw = 0.6 + 0.4 * Math.sin(t * 2.4 + j * 1.7 + i); fillStar(g, x, y, 3.4 + tw * 1.8, 0xfff4d0, 0.5 + 0.5 * tw); });
    });
    // Books that read themselves.
    for (const [bx, by, s, c, p] of [[96, 300, 1, 0xd84a6a, 0], [530, 290, 0.9, 0x3a9ad8, 2], [720, 260, 1.15, 0x5ac87a, 4], [900, 420, 1, 0xe8a03a, 1]]) {
      const y = by + Math.sin(t * 1.1 + p) * 9, fl = 13 + Math.sin(t * 2 + p) * 4;
      poly(g, [[bx - 26 * s, y - fl * s], [bx, y], [bx + 26 * s, y - fl * s], [bx + 26 * s, y + (18 - fl) * s], [bx, y + 18 * s], [bx - 26 * s, y + (18 - fl) * s]], c);
      poly(g, [[bx - 23 * s, y - (fl + 3) * s], [bx, y - 3 * s], [bx + 23 * s, y - (fl + 3) * s], [bx + 23 * s, y + (12 - fl) * s], [bx, y + 12 * s], [bx - 23 * s, y + (12 - fl) * s]], 0xfaf4e4); line(g, [[bx, y - 3 * s], [bx, y + 12 * s]], 1.4, 0x9a8a70);
      for (let k = 0; k < 3; k++) { const q = (t * 0.4 + k / 3 + p) % 1; g.fillStyle(0xffe8a0, 1 - q); g.fillCircle(bx + Math.sin(q * 6 + k * 2) * 12, y - 10 - q * 44, 1.8); }
    }
    // Star-leaves coming down, and one that is late for something.
    for (let i = 0; i < 12; i++) { const k = (t * 0.045 + i / 12) % 1; fillStar(g, 60 + ((i * 131) % 520) + Math.sin(t * 0.8 + i) * 22, 120 + k * 350, 3 + (i % 3), [0xb08aff, 0x8ab0ff, 0xffe8a0][i % 3], 0.85 * Math.sin(k * Math.PI)); }
    const s = (t * 0.11) % 1; if (s < 0.12) { const k = s / 0.12; line(g, [[980 - k * 700, 60 + k * 190], [1040 - k * 700, 44 + k * 190]], 2.4, 0xffffff, 1 - k); }
  },
};

export const STALLS: Record<GiverId, Stall> = { hunt: HUNT, venom: VENOM, silence: SILENCE, harvest: HARVEST, depths: DEPTHS, stone: STONE, life: LIFE, myth: MYTH };
