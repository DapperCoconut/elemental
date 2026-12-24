import Phaser from 'phaser';
import { mix } from '../ui';
import { ACT } from './VoidBots';
import {
  BIG_R, BITE_MS, boltAt, FALL_R, fallAt, fallCount, LASER_MS, LASER_ON, Move, PUNCH_R, RING_MAX, RING_SPEED, SLAM_X, SLAM_Y, STOMP_MS, STOMP_R, SWEEP_H, SWEEP_MS, WAVE_GAP, waveY,
} from './VoidMoves';
import { BRIDGE, BUTTON, FACE, FLOOR, FoeKind, FOES, Orb, RUNE, RUNE_COST } from './VoidTypes';

/** Everything of Perfect Void's that is drawn: his hall, himself, his demons, the balls, the rune and the way out. */

type G = Phaser.GameObjects.Graphics;
export const INK = 0x05020c;
const SKIN = 0x1b0d33, MUSCLE = 0x2c1552, RIM = 0x6a35b8, GLOW = 0xa94dff, HOT = 0xe6c2ff;

/** A limb: thick at one end, bent through `c`, with an inked edge and a lit side. */
export function taper(g: G, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, w1: number, col: number, lit = 0, ink = 3): void {
  const N = 9, side = (pad: number, a: number, b: number): Phaser.Math.Vector2[] => {
    const L: Phaser.Math.Vector2[] = [], R: Phaser.Math.Vector2[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      const dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy), d = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2 + pad;
      L.push(new Phaser.Math.Vector2(x - (dy / d) * w * a, y + (dx / d) * w * a)); R.push(new Phaser.Math.Vector2(x + (dy / d) * w * b, y - (dx / d) * w * b));
    }
    return [...L, ...R.reverse()];
  };
  if (ink) { g.fillStyle(INK, 1); g.fillPoints(side(ink, 1, 1), true); }
  g.fillStyle(col, 1); g.fillPoints(side(0, 1, 1), true);
  if (lit) { g.fillStyle(lit, 0.55); g.fillPoints(side(-0.5, 1, -0.45), true); }
}

function blob(g: G, x: number, y: number, w: number, h: number, col: number, ink = 3): void { g.fillStyle(INK, 1); g.fillEllipse(x, y, w + ink * 2, h + ink * 2); g.fillStyle(col, 1); g.fillEllipse(x, y, w, h); }

/** A slit-pupilled eye. `open` 0–1; `lx`,`ly` where it looks, −1 to 1. */
function eye(g: G, x: number, y: number, r: number, open: number, lx: number, ly: number, hot: number): void {
  if (open < 0.06) { g.lineStyle(2, RIM, 0.8); g.lineBetween(x - r, y, x + r, y); return; }
  const h = r * 1.3 * open;
  g.fillStyle(GLOW, 0.16 + hot * 0.12); g.fillEllipse(x, y, r * 3.5, h * 2.3);
  g.fillStyle(INK, 1); g.fillEllipse(x, y, r * 2 + 5, h + 5);
  g.fillStyle(mix(0xcf8bff, 0xffffff, hot * 0.5), 1); g.fillEllipse(x, y, r * 2, h);
  g.fillStyle(0xf6e6ff, 0.85); g.fillEllipse(x - r * 0.25, y - h * 0.16, r * 1.1, h * 0.45);
  const ix = x + lx * r * 0.5, iy = y + ly * h * 0.16, ir = Math.min(r * 0.62, h * 0.5);
  g.fillStyle(0x8d2cf0, 1); g.fillCircle(ix, iy, ir); g.lineStyle(1.6, 0x3d0a78, 1); g.strokeCircle(ix, iy, ir);
  g.fillStyle(INK, 1); g.fillEllipse(ix, iy, ir * 0.55, ir * 1.75);
  g.fillStyle(0xffffff, 0.9); g.fillCircle(ix - ir * 0.4, iy - ir * 0.4, Math.max(1, ir * 0.2));
}

/** A glowing chain wound round a point, half of it behind. */
export function chain(g: G, x: number, y: number, rx: number, ry: number, front: boolean, t: number, a = 1): void {
  const n = Math.round(rx / 4.2) * 2;
  for (let i = 0; i < n; i++) {
    const q = (i / n) * Math.PI * 2 + t * 0.5, s = Math.sin(q);
    if ((s > 0) !== front) continue;
    const px = x + Math.cos(q) * rx, py = y + s * ry + Math.cos(q) * ry * 0.35;
    g.fillStyle(GLOW, 0.14 * a); g.fillCircle(px, py, 9);
    g.lineStyle(2.4, i % 2 ? 0xc27bff : HOT, a); if (i % 2) g.strokeEllipse(px, py, 9, 5); else g.strokeEllipse(px, py, 5, 6);
  }
}

// ── The hall ───────────────────────────────────────────────────────────

const hash = (n: number): number => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** Painted once. */
export function paintHall(scene: Phaser.Scene, W: number, H: number): Phaser.GameObjects.RenderTexture {
  const g = scene.make.graphics({}, false), { l, r, t, b } = FLOOR;
  g.fillStyle(0x05030f, 1); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) { g.fillStyle(0x1a1046, 0.1); g.fillEllipse(W / 2, 170, 1250 - i * 110, 420 - i * 36); }
  for (let i = 0; i < 26; i++) { g.lineStyle(1.6, 0x2b2a80, 0.32); g.beginPath(); g.arc(W / 2, 380, 210 + i * 15, Math.PI * (1.08 + hash(i) * 0.3), Math.PI * (1.45 + hash(i + 9) * 0.45)); g.strokePath(); }
  for (let i = 0; i < 90; i++) { g.fillStyle(0x9d86ff, 0.25 + hash(i + 40) * 0.5); g.fillCircle(hash(i) * W, hash(i + 200) * 260, 0.6 + hash(i + 70) * 1.2); }
  // Great leaning pillars of purple brick, crossing in the corners.
  const pillar = (x0: number, y0: number, x1: number, y1: number, w: number): void => {
    const a = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0), nx = -Math.sin(a), ny = Math.cos(a), P = (u: number, v: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x0 + Math.cos(a) * u + nx * v, y0 + Math.sin(a) * u + ny * v);
    g.fillStyle(INK, 1); g.fillPoints([P(0, -w / 2 - 16), P(len, -w / 2 - 16), P(len, w / 2 + 16), P(0, w / 2 + 16)], true);
    g.fillStyle(0x3a0d70, 1); g.fillPoints([P(0, -w / 2 - 12), P(len, -w / 2 - 12), P(len, w / 2 + 12), P(0, w / 2 + 12)], true);
    g.fillStyle(0x230646, 1); g.fillPoints([P(0, -w / 2), P(len, -w / 2), P(len, w / 2), P(0, w / 2)], true);
    const cols = 4, bw = w / cols, bl = 44;
    for (let c = 0; c < cols; c++) for (let u = (c % 2) * -bl * 0.5; u < len; u += bl) {
      const k = hash(u * 0.13 + c * 7 + x0), v = -w / 2 + c * bw;
      g.fillStyle(mix(0x5a10a0, 0x7a1ad0, k), 1); g.fillPoints([P(u + 2, v + 2), P(u + bl - 2, v + 2), P(u + bl - 2, v + bw - 2), P(u + 2, v + bw - 2)], true);
      if (k > 0.7) { g.fillStyle(0x9a3cf0, 0.35); g.fillPoints([P(u + 4, v + 3), P(u + bl - 6, v + 3), P(u + bl - 12, v + bw * 0.45), P(u + 4, v + bw * 0.45)], true); }
    }
    g.lineStyle(2, INK, 0.9); for (const v of [-w / 2 - 4, w / 2 + 4]) { const p = P(0, v), q = P(len, v); g.lineBetween(p.x, p.y, q.x, q.y); }
  };
  pillar(-40, 210, 190, -60, 92); pillar(W + 40, 210, W - 190, -60, 92); pillar(-60, 60, 90, 330, 84); pillar(W + 60, 60, W - 90, 330, 84);
  // His demons, climbing on the brick.
  const cling = (x: number, y: number, s: number, a: number): void => {
    g.fillStyle(INK, 1); g.fillEllipse(x, y, 20 * s, 15 * s);
    for (const d of [-1, 1]) { const q = a * d * 0.2; g.fillTriangle(x + d * 4 * s, y - 5 * s, x + d * 13 * s, y - 15 * s + q, x + d * 10 * s, y - 3 * s); g.lineStyle(2.6 * s, INK, 1); g.lineBetween(x + d * 7 * s, y, x + d * 17 * s, y + 4 * s); g.lineBetween(x + d * 17 * s, y + 4 * s, x + d * 15 * s, y + 12 * s); g.lineBetween(x + d * 5 * s, y + 5 * s, x + d * 10 * s, y + 14 * s); }
    g.fillStyle(0xb866ff, 0.9); g.fillRect(x - 5 * s, y - 1.5 * s, 3.4 * s, 1.5 * s); g.fillRect(x + 1.6 * s, y - 1.5 * s, 3.4 * s, 1.5 * s);
  };
  ([[64, 96, 1.1], [132, 34, 0.8], [30, 190, 0.9], [W - 60, 92, 1], [W - 126, 40, 0.8], [W - 26, 206, 1.1], [92, 214, 0.7], [W - 96, 160, 0.7]] as const).forEach(([x, y, s], i) => cling(x, y, s, i));
  // The floor: one giant slab of grey, cracked, hanging over nothing.
  g.fillStyle(INK, 1); g.fillRect(l - 40, t - 34, r - l + 80, H);
  g.fillStyle(0x3c3846, 1); g.fillRect(l - 32, t - 26, r - l + 64, H);
  g.fillStyle(0x55505f, 1); g.fillRect(l - 32, t - 26, r - l + 64, 16);
  g.fillStyle(0x6b6676, 1); g.fillRect(l - 32, t - 26, r - l + 64, 4);
  g.fillStyle(0x2b2833, 1); g.fillRect(l - 32, t - 10, r - l + 64, 5);
  const cw = (r - l + 64) / 10, ch = 88;
  for (let y = t - 4, j = 0; y < H; y += ch, j++) for (let i = 0; i < 10; i++) {
    const x = l - 32 + i * cw, k = hash(i * 3.1 + j * 17);
    g.fillStyle(mix(0x4a4653, 0x625d6c, k), 1); g.fillRect(x + 2, y + 2, cw - 4, ch - 4);
    g.fillStyle(0xffffff, 0.05); g.fillRect(x + 2, y + 2, cw - 4, 3); g.fillStyle(0, 0.14); g.fillRect(x + 2, y + ch - 7, cw - 4, 5);
    if (k > 0.72) { g.lineStyle(1.6, 0x26232e, 0.9); let px = x + cw * 0.3, py = y + 8; g.beginPath(); g.moveTo(px, py); for (let n = 0; n < 5; n++) { px += (hash(n + k * 99) - 0.4) * 30; py += 14; g.lineTo(px, py); } g.strokePath(); }
  }
  // Runes cut in it, all but one of them dead.
  for (const [x, y, s] of [[134, 356, 1], [134, 660, 1], [1066, 660, 1], [600, 494, 2.1]] as const) {
    g.lineStyle(3, 0x2c2836, 0.9); g.strokeCircle(x, y, 44 * s); g.strokeCircle(x, y, 34 * s);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.57, q = a + 2.094; g.lineBetween(x + Math.cos(a) * 34 * s, y + Math.sin(a) * 34 * s, x + Math.cos(q) * 34 * s, y + Math.sin(q) * 34 * s); }
  }
  for (let i = 0; i < 5; i++) { g.fillStyle(0x5a1aa8, 0.05); g.fillRect(l - 32, t - 26, r - l + 64, 26 + i * 26); }
  const rt = scene.add.renderTexture(0, 0, W, H).setOrigin(0).setDepth(-50);
  rt.draw(g);
  g.destroy();
  return rt;
}

// ── Himself ────────────────────────────────────────────────────────────

export interface BossLook {
  t: number; phase: number; /** 0 shut, 1 hanging open. */ jaw: number; lookX: number; lookY: number;
  shield: number; hurt: number; /** 0–1 as he comes down. */ dying: number; rise: number;
  hands: { x: number; y: number; fist: number; up: number }[];
}

/** Shoulders, ribs and arms, behind his hands. */
export function drawBoss(g: G, b: BossLook): void {
  const s = b.t / 1000, sink = b.dying * 330 + (1 - b.rise) * 330, x = FACE.x + Math.sin(s * 0.7) * 5, y = FACE.y + Math.sin(s * 1.1) * 4 + sink + b.jaw * 6, rage = b.phase >= 4 ? 1 : b.phase >= 2 ? 0.6 : 0.2;
  const body = mix(SKIN, 0x8d5ae0, b.hurt * 0.6), flesh = mix(MUSCLE, 0xc79bff, b.hurt * 0.5), breathe = Math.sin(s * (b.jaw > 0.5 ? 4 : 1.6)) * (b.jaw > 0.5 ? 5 : 2.5);
  for (let i = 4; i > 0; i--) { g.fillStyle(GLOW, 0.02 + rage * 0.016); g.fillEllipse(x, y, 300 + i * 120, 170 + i * 60); }
  // Arms first, from shoulders wider than the screen shows.
  b.hands.forEach((h, i) => {
    const d = i ? 1 : -1, sx = x + d * 196, sy = y + 6 + breathe, ex = (sx + h.x) / 2 + d * 96, ey = Math.min(sy, h.y) - 54 - h.up * 0.2;
    taper(g, sx, sy, ex, ey, h.x, h.y - 26, 66, 40, body, RIM);
    taper(g, sx + d * 6, sy + 10, ex - d * 14, ey + 22, h.x - d * 9, h.y - 22, 26, 13, flesh, 0, 2);
    // Eyes in the arm, where the sinews part.
    const mx = sx * 0.3 + ex * 0.5 + h.x * 0.2, my = sy * 0.3 + ey * 0.5 + h.y * 0.2;
    eye(g, mx, my + 4, 13, 0.8, b.lookX, b.lookY, b.hurt);
  });
  // The chest: ribs like fingers closed over eyes.
  blob(g, x, y + 78, 300, 130, body, 4);
  for (const d of [-1, 1]) {
    blob(g, x + d * 176, y + 14 + breathe, 118, 84, body, 4);
    taper(g, x + d * 230, y + 10 + breathe, x + d * 190, y - 44 + breathe, x + d * 118, y + 6, 26, 14, flesh, RIM);
    taper(g, x + d * 238, y + 34 + breathe, x + d * 180, y - 6 + breathe, x + d * 112, y + 32, 22, 12, flesh, 0);
    eye(g, x + d * 194, y - 12 + breathe, 20, 0.9, b.lookX, b.lookY, b.hurt);
    for (let k = 0; k < 3; k++) {
      eye(g, x + d * (78 + k * 14), y + 62 + k * 21, 12 - k, 0.85, b.lookX, b.lookY, b.hurt);
      taper(g, x + d * 26, y + 46 + k * 19, x + d * (112 + k * 8), y + 38 + k * 20 + breathe * 0.5, x + d * (138 - k * 6), y + 84 + k * 18, 15, 8, flesh, RIM, 2);
    }
    // Neck strings.
    taper(g, x + d * 22, y + 20, x + d * 40, y + 44, x + d * 74, y + 50, 18, 24, body, RIM, 2);
  }
  drawHead(g, x, y, b, body, rage);
  if (b.shield > 0.02) {
    const a = b.shield, R = 210;
    for (let i = 0; i < 3; i++) { g.lineStyle(9 - i * 3, i === 2 ? HOT : GLOW, a * (0.16 + i * 0.24)); g.strokeEllipse(x, y + 12, R * 2 + i * 5, 268 + i * 4); }
    g.fillStyle(GLOW, a * 0.08); g.fillEllipse(x, y + 12, R * 2, 268);
    for (let i = 0; i < 12; i++) { const q = i * 0.5236 + s * 0.4, hx = x + Math.cos(q) * R * 0.86, hy = y + 12 + Math.sin(q) * 114; hexagon(g, hx, hy, 17, HOT, a * (0.2 + 0.2 * Math.sin(s * 3 + i))); }
  }
}

function hexagon(g: G, x: number, y: number, r: number, c: number, a: number): void { g.lineStyle(1.8, c, a); g.beginPath(); for (let i = 0; i <= 6; i++) { const q = (i * Math.PI) / 3; if (i) g.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); else g.moveTo(x + r, y); } g.strokePath(); }

function drawHead(g: G, x: number, y: number, b: BossLook, body: number, rage: number): void {
  const s = b.t / 1000, V = (px: number, py: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + px, y + py), drop = 20 + b.jaw * 40;
  // The jaw hangs behind the helm; in it, the eye.
  g.fillStyle(INK, 1); g.fillPoints([V(-58, 22), V(58, 22), V(46, 48 + drop), V(22, 66 + drop), V(-22, 66 + drop), V(-46, 48 + drop)], true);
  g.fillStyle(body, 1); g.fillPoints([V(-54, 22), V(54, 22), V(42, 46 + drop), V(20, 62 + drop), V(-20, 62 + drop), V(-42, 46 + drop)], true);
  g.fillStyle(0x020006, 1); g.fillPoints([V(-40, 20), V(40, 20), V(32, 40 + drop), V(15, 50 + drop), V(-15, 50 + drop), V(-32, 40 + drop)], true);
  const open = 0.22 + b.jaw * 0.78;
  eye(g, x, y + 32 + drop * 0.5, 16 + b.jaw * 12, open, b.lookX, b.lookY, Math.max(b.hurt, b.jaw * (0.5 + 0.5 * Math.sin(s * 7))));
  for (let i = -3; i <= 3; i++) { g.fillStyle(0xbda6d8, 1); g.fillTriangle(x + i * 8 - 3.6, y + 48 + drop - Math.abs(i) * 3, x + i * 8 + 3.6, y + 48 + drop - Math.abs(i) * 3, x + i * 8, y + 36 + drop - Math.abs(i) * 3); }
  // Horns: tall, thick, and bending in on each other.
  for (const d of [-1, 1]) {
    taper(g, x + d * 66, y - 40, x + d * 122, y - 108, x + d * 46, y - 150, 46, 3, mix(body, 0, 0.25), RIM, 4);
    for (let k = 0; k < 3; k++) { g.lineStyle(2, INK, 0.8); g.lineBetween(x + d * (74 + k * 7), y - 62 - k * 17, x + d * (98 - k * 1), y - 70 - k * 19); }
  }
  // The helm: a skull with no eyes, only the slits where they were.
  const helm = (p: number): Phaser.Math.Vector2[] => [V(-88 - p, -58), V(-52, -84 - p), V(0, -96 - p), V(52, -84 - p), V(88 + p, -58), V(82 + p, -8), V(90 + p, 14), V(72 + p, 40 + p), V(44, 30 + p), V(20, 24 + p), V(0, 30 + p), V(-20, 24 + p), V(-44, 30 + p), V(-72 - p, 40 + p), V(-90 - p, 14), V(-82 - p, -8)];
  g.fillStyle(INK, 1); g.fillPoints(helm(4), true); g.fillStyle(body, 1); g.fillPoints(helm(0), true);
  g.fillStyle(mix(body, RIM, 0.35), 1); g.fillPoints([V(-52, -82), V(0, -94), V(52, -82), V(34, -62), V(0, -70), V(-34, -62)], true);
  g.fillStyle(mix(body, 0, 0.35), 1); g.fillPoints([V(-86, -54), V(-60, -70), V(-66, -8), V(-76, 34), V(-88, 14), V(-80, -8)], true); g.fillPoints([V(86, -54), V(60, -70), V(66, -8), V(76, 34), V(88, 14), V(80, -8)], true);
  g.lineStyle(3, INK, 0.9); g.lineBetween(x, y - 66, x, y + 8);
  for (const d of [-1, 1]) for (let k = 0; k < 5; k++) {
    // Wrinkles fanned from the bridge of the nose, lit from inside when he is angry.
    const yy = -42 + k * 13, x0 = d * (9 + Math.abs(k - 2) * 3), x1 = d * (62 - Math.abs(k - 2) * 5), y1 = yy + (k - 2) * 7;
    g.lineStyle(7 - Math.abs(k - 2), INK, 1); g.beginPath(); g.moveTo(x + x0, y + yy + 4); g.lineTo(x + (x0 + x1) / 2, y + yy + (k - 2) * 2); g.lineTo(x + x1, y + y1); g.strokePath();
    const lit = (0.25 + rage * 0.6 + 0.15 * Math.sin(s * 5 + k)) * (1 - b.jaw * 0.65);
    g.lineStyle(2.2 - Math.abs(k - 2) * 0.4, mix(GLOW, HOT, rage * 0.6), lit); g.beginPath(); g.moveTo(x + x0 + d * 4, y + yy + 4); g.lineTo(x + (x0 + x1) / 2, y + yy + (k - 2) * 2); g.lineTo(x + x1 - d * 5, y + y1); g.strokePath();
  }
  for (let i = -4; i <= 4; i++) { const ty = y + 27 - (i % 2 ? 3 : 0); g.fillStyle(0xcdb9e6, 1); g.fillTriangle(x + i * 9 - 4.4, ty, x + i * 9 + 4.4, ty, x + i * 9, ty + 13 - Math.abs(i)); }
  g.lineStyle(2, RIM, 0.75); g.beginPath(); g.moveTo(x - 82, y - 56); g.lineTo(x - 50, y - 80); g.lineTo(x, y - 91); g.lineTo(x + 50, y - 80); g.strokePath();
}

/** One of his hands, on the floor's edge or on its way down onto somebody. */
export function drawHand(g: G, h: { x: number; y: number; fist: number; up: number }, side: number, t: number, phase: number, hurt: number): void {
  const { x, y, fist } = h, s = t / 1000, d = side ? 1 : -1, body = mix(SKIN, 0x8d5ae0, hurt * 0.6), lit = mix(RIM, 0xffffff, phase >= 4 ? 0.15 : 0);
  chain(g, x, y - 26, 38, 11, false, s * d);
  if (fist < 0.55) {
    // Spread, claws over the edge.
    const k = fist / 0.55;
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 2 + (i - 1.5) * -0.42 * d, wave = Math.sin(s * 1.7 + i * 0.9) * 4, L = (62 - Math.abs(i - 1.4) * 7) * (1 - k * 0.45), kx = x + Math.cos(a) * L * 0.62, ky = y + Math.sin(a) * L * 0.4 - 9 + wave * 0.4, ex = x + Math.cos(a) * L * 1.16, ey = y + Math.sin(a) * L + 8 + wave;
      taper(g, x + Math.cos(a) * 14, y + Math.sin(a) * 8, kx, ky - 8, ex, ey, 24, 13, body, lit);
      taper(g, ex, ey - 4, ex + Math.cos(a) * 9, ey + 10, ex + Math.cos(a) * 5 - d * 4, ey + 27, 12, 1.5, 0x0d0618, HOT, 2);
      g.lineStyle(2, INK, 0.8); g.lineBetween(kx - 8, ky + 2, kx + 8, ky + 3);
    }
    taper(g, x - d * 20, y - 6, x - d * 62, y - 6, x - d * 60, y + 24, 22, 11, body, lit); taper(g, x - d * 60, y + 20, x - d * 62, y + 36, x - d * 50, y + 44, 11, 1.5, 0x0d0618, HOT, 2);
    blob(g, x, y - 4, 74, 52, body); g.fillStyle(MUSCLE, 1); g.fillEllipse(x - d * 6, y - 2, 46, 30); g.fillStyle(lit, 0.35); g.fillEllipse(x - 8, y - 16, 40, 12);
  } else {
    blob(g, x, y, 92, 82, body, 4);
    for (let i = 0; i < 4; i++) { const px = x + (i - 1.5) * 22; blob(g, px, y + 20, 25, 34, mix(body, MUSCLE, 0.6), 2.5); g.fillStyle(lit, 0.55); g.fillEllipse(px - 3, y + 8, 12, 7); g.fillStyle(INK, 0.9); g.fillTriangle(px - 6, y + 36, px + 6, y + 36, px, y + 47); }
    taper(g, x - d * 42, y - 8, x - d * 40, y + 26, x + d * 4, y + 32, 24, 13, body, lit); g.fillStyle(lit, 0.3); g.fillEllipse(x - 8, y - 24, 58, 18);
  }
  chain(g, x, y - 26, 38, 11, true, s * d);
}

// ── His demons ─────────────────────────────────────────────────────────

/** A hunched thing with great curved horns, big claws, and nothing in its face but a glow. `tint`: neon, when they are ours. */
export function drawDemon(g: G, kind: FoeKind, x: number, y: number, face: number, t: number, wind: number, hurt: number, tint = 0, scale = 1): void {
  const r = FOES[kind].r * scale, s = t / 1000, d = Math.cos(face) >= 0 ? 1 : -1, look = Math.sin(face), run = Math.sin(s * 11 + x * 0.05), bob = Math.abs(run) * r * 0.12;
  const skin = tint ? mix(tint, 0x12002a, 0.35) : mix(kind === 'brute' ? 0x1d1030 : 0x170b2b, 0xffffff, hurt * 0.6), lit = tint || RIM, glow = tint ? 0xffffff : 0xb44dff, cy = y - r * 0.35 - bob;
  g.fillStyle(0, 0.34); g.fillEllipse(x, y + r * 0.92, r * 2.1, r * 0.6);
  if (tint) { g.fillStyle(tint, 0.2); g.fillCircle(x, y, r * 1.7); }
  // Tail, legs and their clawed feet.
  taper(g, x - d * r * 0.5, cy + r * 0.5, x - d * r * 1.5, cy + r * 0.7, x - d * r * 1.5, cy - r * 0.2 + run * 3, r * 0.3, 1.5, skin, 0, 1.6);
  for (const k of [-1, 1]) {
    const fx = x + k * r * 0.5 + run * k * r * 0.24, fy = y + r * 0.86;
    taper(g, x + k * r * 0.34, cy + r * 0.45, x + k * r * 0.8, cy + r * 0.8, fx, fy - 2, r * 0.42, r * 0.26, skin, 0, 1.8);
    blob(g, fx + d * r * 0.12, fy, r * 0.74, r * 0.32, skin, 1.6); g.fillStyle(lit, 0.9); for (let c = -1; c <= 1; c++) g.fillTriangle(fx + d * r * 0.3 + c * r * 0.16 - 1.6, fy + r * 0.05, fx + d * r * 0.3 + c * r * 0.16 + 1.6, fy + r * 0.05, fx + d * r * 0.5 + c * r * 0.18, fy + r * 0.24);
  }
  // Hunched back, and a spine of nubs.
  blob(g, x - d * r * 0.1, cy + r * 0.28, r * 1.25, r * 1.12, skin, 2); g.fillStyle(lit, 0.28); g.fillEllipse(x - d * r * 0.3, cy, r * 0.8, r * 0.4);
  if (kind === 'brute') plates(g, x, cy, r, d, tint || 0x4d4a63);
  // Long arms, hands bigger than its head.
  for (const k of [-1, 1]) {
    const up = kind === 'hurler' && k === d ? wind : kind === 'imp' ? wind : 0, hx = x + k * r * 1.1 + d * r * (0.2 + up * 0.5) + Math.cos(face) * up * r * 0.4, hy = cy + r * (0.82 - up * 1.4) - run * k * r * 0.16 + look * up * r * 0.5;
    if (kind === 'laser' && k === d) continue;
    taper(g, x + k * r * 0.45, cy + r * 0.05, x + k * r * 1.25, cy + r * 0.05, hx, hy, r * 0.34, r * 0.24, skin, lit, 1.8);
    blob(g, hx, hy, r * 0.6, r * 0.52, skin, 1.6);
    for (let c = -1; c <= 1; c++) taper(g, hx + c * r * 0.16, hy + r * 0.12, hx + c * r * 0.32 + d * 2, hy + r * 0.4, hx + c * r * 0.26 + d * r * 0.2, hy + r * 0.66, r * 0.15, 1, skin, lit, 1.2);
    if (kind === 'hurler' && k === d) { g.fillStyle(glow, 0.25 + up * 0.4); g.fillCircle(hx, hy - r * 0.45, r * (0.45 + up * 0.3)); g.fillStyle(0xffffff, 0.9); g.fillCircle(hx, hy - r * 0.45, r * (0.14 + up * 0.14)); }
  }
  // Head low and forward, horns swept back.
  const hx = x + d * r * 0.42, hy = cy - r * 0.42 + look * 2;
  for (const k of [-1, 1]) taper(g, hx + k * r * 0.4, hy - r * 0.26, hx + k * r * 1.15 - d * r * 0.2, hy - r * 0.62, hx + k * r * 0.62 - d * r * 0.5, hy - r * 1.42, r * 0.36, 1.2, kind === 'caller' ? 0x3a1470 : mix(skin, 0, 0.25), lit, 1.8);
  if (kind === 'caller') { taper(g, hx, hy - r * 0.4, hx, hy - r * 1.1, hx - d * r * 0.1, hy - r * 1.75, r * 0.3, 1.2, 0x3a1470, HOT, 1.8); chain(g, x, cy + r * 0.3, r * 1.25, r * 0.34, true, s * 2, 0.5 + wind * 0.5); g.lineStyle(2.4, HOT, 0.3 + wind * 0.6); g.strokeEllipse(x, y + r * 0.9, r * (2.6 + wind), r * (0.8 + wind * 0.3)); }
  blob(g, hx, hy, r * 1.12, r * 0.92, skin, 2);
  for (const k of [-1, 1]) { const ex = hx + d * r * 0.12 + k * r * 0.26, ey = hy - r * 0.06; g.fillStyle(glow, 0.3); g.fillCircle(ex, ey, r * 0.24); g.fillStyle(tint ? 0xffffff : 0xe0a8ff, 1); g.fillTriangle(ex - k * r * 0.17, ey + r * 0.07, ex + k * r * 0.19, ey - r * 0.13, ex + k * r * 0.12, ey + r * 0.09); }
  g.lineStyle(1.6, glow, 0.95); g.beginPath(); for (let i = 0; i <= 6; i++) { const gx = hx + d * r * 0.12 + (i / 6 - 0.5) * r * 0.72, gy = hy + r * (0.2 + (i % 2) * 0.1 - Math.abs(i - 3) * 0.035); if (i) g.lineTo(gx, gy); else g.moveTo(gx, gy); } g.strokePath();
  if (kind === 'laser') cannon(g, x, cy, r, face, wind, s);
}

function plates(g: G, x: number, y: number, r: number, d: number, steel: number): void {
  for (const k of [-1, 1]) { blob(g, x + k * r * 0.62, y - r * 0.08, r * 0.86, r * 0.62, steel, 2); g.fillStyle(0xffffff, 0.2); g.fillEllipse(x + k * r * 0.62 - 3, y - r * 0.2, r * 0.5, r * 0.18); g.fillStyle(INK, 1); g.fillTriangle(x + k * r * 0.5, y - r * 0.3, x + k * r * 0.8, y - r * 0.3, x + k * r * 0.72, y - r * 0.78); }
  g.fillStyle(INK, 1); g.fillRoundedRect(x - r * 0.62, y + r * 0.1, r * 1.24, r * 0.62, 5); g.fillStyle(steel, 1); g.fillRoundedRect(x - r * 0.56, y + r * 0.15, r * 1.12, r * 0.5, 4); g.fillStyle(GLOW, 0.9); g.fillRect(x - r * 0.4 + d * 2, y + r * 0.36, r * 0.8, 2.4);
}

function cannon(g: G, x: number, y: number, r: number, a: number, wind: number, s: number): void {
  const c = Math.cos(a), n = Math.sin(a), P = (u: number, v: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + c * u - n * v, y + r * 0.2 + n * u + c * v), q = (u0: number, u1: number, w: number, col: number): void => { g.fillStyle(col, 1); g.fillPoints([P(u0, -w), P(u1, -w * 0.85), P(u1, w * 0.85), P(u0, w)], true); };
  q(-r * 0.6, r * 1.75, r * 0.42, INK); q(-r * 0.5, r * 1.65, r * 0.32, 0x38304f); q(-r * 0.5, r * 1.65, r * 0.1, 0x645a86); q(r * 1.4, r * 1.85, r * 0.5, INK); q(r * 1.46, r * 1.78, r * 0.4, 0x7a5cc0);
  for (let i = 0; i < 3; i++) { const p = P(r * (0.1 + i * 0.42), 0); g.fillStyle(GLOW, 0.35 + 0.65 * Math.max(0, Math.sin(s * 6 + i * 1.4))); g.fillCircle(p.x, p.y, r * 0.11); }
  const m = P(r * 1.9, 0); g.fillStyle(GLOW, 0.2 + wind * 0.4); g.fillCircle(m.x, m.y, r * (0.3 + wind * 0.6)); g.fillStyle(0xffffff, wind); g.fillCircle(m.x, m.y, r * 0.3 * wind);
}

// ── Balls, rocks, rune ─────────────────────────────────────────────────

export function drawOrb(g: G, o: Orb, t: number): void {
  const s = t / 1000 + o.id, R = (o.big ? 27 : 19) * Math.min(1, 0.2 + o.age / 350), hot = o.fly > 0, y = o.y + (hot ? 0 : Math.sin(s * 2.2) * 5);
  if (!hot) { g.fillStyle(0, 0.28); g.fillEllipse(o.x, o.y + R + 15, R * 1.7, R * 0.5); }
  for (let i = 3; i > 0; i--) { g.fillStyle(GLOW, hot ? 0.16 : 0.09); g.fillCircle(o.x, y, R + i * (hot ? 11 : 7)); }
  g.fillStyle(0x2a0a55, 1); g.fillCircle(o.x, y, R); g.fillStyle(0x7c22e0, 1); g.fillCircle(o.x, y, R * 0.8); g.fillStyle(0xc276ff, 1); g.fillCircle(o.x - R * 0.12, y - R * 0.14, R * 0.52); g.fillStyle(0xffffff, 0.95); g.fillCircle(o.x - R * 0.18, y - R * 0.22, R * 0.24);
  for (let i = 0; i < (o.big ? 8 : 6); i++) {
    const a = i * 1.047 + s * 1.9 + Math.sin(s * 17 + i) * 0.25;
    let px = o.x + Math.cos(a) * R * 0.7, py = y + Math.sin(a) * R * 0.7;
    g.lineStyle(i % 2 ? 1.6 : 2.6, i % 2 ? 0xffffff : 0xd59bff, 0.9); g.beginPath(); g.moveTo(px, py);
    for (let k = 1; k < 4; k++) { const q = a + Math.sin(s * 23 + i * 3 + k * 5) * 0.5, L = R * (0.7 + k * 0.33); px = o.x + Math.cos(q) * L; py = y + Math.sin(q) * L; g.lineTo(px, py); }
    g.strokePath();
  }
}

export function drawBigRock(g: G, x: number, y: number, t: number, reach: boolean): void {
  const V = (a: number, r: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + Math.cos(a) * r, y - 14 + Math.sin(a) * r * 0.86), R = [40, 34, 42, 36, 43, 35, 41, 38];
  g.fillStyle(0x1a1722, 0.8); g.fillEllipse(x, y + 18, 108, 34); g.lineStyle(2.5, 0x1a1722, 0.9); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; g.lineBetween(x + Math.cos(a) * 40, y + 18 + Math.sin(a) * 12, x + Math.cos(a) * 66, y + 18 + Math.sin(a) * 21); }
  g.fillStyle(INK, 1); g.fillPoints(R.map((r, i) => V(i * 0.785, r + 4)), true); g.fillStyle(0x4d4560, 1); g.fillPoints(R.map((r, i) => V(i * 0.785, r)), true);
  g.fillStyle(0x6e6486, 1); g.fillPoints([V(3.3, 34), V(4, 40), V(4.8, 38), V(5.4, 30), V(4.4, 10)], true); g.fillStyle(0x352e45, 1); g.fillPoints([V(0.2, 36), V(0.9, 36), V(1.6, 38), V(1, 12)], true);
  g.lineStyle(3, GLOW, 0.6 + 0.3 * Math.sin(t / 260)); g.beginPath(); g.moveTo(x - 20, y - 34); g.lineTo(x - 5, y - 18); g.lineTo(x - 11, y - 3); g.lineTo(x + 9, y + 9); g.moveTo(x - 5, y - 18); g.lineTo(x + 18, y - 26); g.strokePath();
  if (reach) { g.lineStyle(2.5, 0xffd27a, 0.6 + 0.3 * Math.sin(t / 160)); g.strokeEllipse(x, y + 16, 118, 42); }
}

/** `fill`: how far along the next shard is, while somebody stands on it. */
export function drawRune(g: G, lv: number, paid: number, fill: number, t: number, mine: boolean): void {
  const { x, y, r } = RUNE, s = t / 1000, on = 0.35 + lv * 0.16;
  g.fillStyle(0x15082a, 1); g.fillCircle(x, y, r); for (let i = 3; i > 0; i--) { g.fillStyle(GLOW, 0.05 + lv * 0.018); g.fillCircle(x, y, r + i * 8); }
  g.lineStyle(4, GLOW, on); g.strokeCircle(x, y, r - 2); g.lineStyle(2, HOT, on); g.strokeCircle(x, y, r - 12);
  for (let k = 0; k < 2; k++) { const pts = [0, 1, 2].map((i) => { const a = i * 2.094 + s * (k ? -0.35 : 0.35) + k * 1.047; return new Phaser.Math.Vector2(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13)); }); g.lineStyle(2.4, k ? GLOW : HOT, on); g.strokePoints(pts, true); }
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 - 1.5708, px = x + Math.cos(a) * (r + 13), py = y + Math.sin(a) * (r + 13), lit = i < lv; g.fillStyle(INK, 1); diamond(g, px, py, 11); g.fillStyle(lit ? 0xd58cff : 0x3a2a55, 1); diamond(g, px, py, 7.5); if (lit) { g.fillStyle(0xffffff, 0.8); diamond(g, px - 1, py - 2, 2.8); } }
  const need = RUNE_COST[lv];
  if (need) for (let i = 0; i < need; i++) { const px = x + (i - (need - 1) / 2) * 17; g.fillStyle(INK, 1); diamond(g, px, y, 10); g.fillStyle(i < paid ? 0xe6b0ff : 0x4a3570, 1); diamond(g, px, y, 7); if (i === paid && fill > 0) { g.fillStyle(0xffffff, 0.9); diamond(g, px, y, 7 * fill); } }
  else { g.fillStyle(0xffffff, 0.8); diamond(g, x, y, 11 + Math.sin(s * 4) * 2); }
  if (mine && need) { g.lineStyle(2.5, 0xffd27a, 0.5 + 0.3 * Math.sin(t / 200)); g.strokeCircle(x, y, r + 25); }
}
export function diamond(g: G, x: number, y: number, s: number): void { g.fillPoints([new Phaser.Math.Vector2(x, y - s * 1.25), new Phaser.Math.Vector2(x + s * 0.8, y), new Phaser.Math.Vector2(x, y + s * 1.25), new Phaser.Math.Vector2(x - s * 0.8, y)], true); }

// ── Warnings and blows ─────────────────────────────────────────────────

function warn(g: G, x: number, y: number, r: number, k: number): void {
  g.fillStyle(0x3b0a6e, 0.34); g.fillCircle(x, y, r); g.fillStyle(0xb13cff, 0.3); g.fillCircle(x, y, r * Math.min(1, k));
  g.lineStyle(3.4, mix(0xc26bff, 0xffffff, k > 0.75 ? 0.6 : 0), 0.9); g.strokeCircle(x, y, r); g.lineStyle(2, 0xf1d6ff, 0.6); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; g.lineBetween(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95); }
}

function crest(g: G, x: number, y: number, r: number, fade: number): void {
  g.lineStyle(20, 0x3c0a78, 0.4 * fade); g.strokeCircle(x, y, r); g.lineStyle(9, 0xa94dff, 0.85 * fade); g.strokeCircle(x, y, r + 3); g.lineStyle(3, 0xffffff, 0.9 * fade); g.strokeCircle(x, y, r + 7);
}

export function drawMoveGround(g: G, m: Move, time: number): void {
  const { v, t } = m;
  switch (m.k) {
    case 'punch': {
      if (t < v[3]) { warn(g, v[1], v[2], PUNCH_R, t / v[3]); return; }
      const a = t - v[3], r = a * RING_SPEED;
      if (a < 700) crater(g, v[1], v[2], PUNCH_R, 1 - a / 700);
      if (r < RING_MAX) crest(g, v[1], v[2], r, 1 - (r / RING_MAX) ** 4);
      return;
    }
    case 'slam': {
      for (const x of SLAM_X) if (t < v[0]) warn(g, x, SLAM_Y, PUNCH_R + 8, t / v[0]); else if (t - v[0] < 800) crater(g, x, SLAM_Y, PUNCH_R, 1 - (t - v[0]) / 800);
      if (t < v[0]) { g.fillStyle(0xb13cff, 0.1 + 0.06 * Math.sin(time / 90)); g.fillRect(FLOOR.l - 32, SLAM_Y, FLOOR.r - FLOOR.l + 64, 26); return; }
      for (let i = 0; i < v[1]; i++) {
        const y = waveY(m, i);
        if (t < v[0] + i * WAVE_GAP || y > FLOOR.b + 34) continue;
        const l = FLOOR.l - 32, n = 40, w = (FLOOR.r - FLOOR.l + 64) / n, up: Phaser.Math.Vector2[] = [];
        for (let k = 0; k <= n; k++) up.push(new Phaser.Math.Vector2(l + k * w, y + 8 + Math.sin(k * 1.3 + time / 60) * 3 - (k % 2 ? 11 : 2)));
        g.fillStyle(0x3c0a78, 0.4); g.fillRect(l, y - 34, w * n, 36);
        g.fillStyle(0xa94dff, 0.9); g.fillPoints([new Phaser.Math.Vector2(l, y - 12), ...up.map((p) => new Phaser.Math.Vector2(p.x, p.y + 6)), new Phaser.Math.Vector2(l + w * n, y - 12)], true); g.lineStyle(3, 0xffffff, 0.95); g.strokePoints(up.map((p) => new Phaser.Math.Vector2(p.x, p.y + 5)), false);
      }
      return;
    }
    case 'sweep': {
      if (t > v[2] + SWEEP_MS) return;
      const k = Math.min(1, t / v[2]), l = FLOOR.l - 32, w = FLOOR.r - FLOOR.l + 64;
      g.fillStyle(0x3b0a6e, 0.32); g.fillRect(l, v[1] - SWEEP_H, w, SWEEP_H * 2); g.fillStyle(0xb13cff, 0.25); g.fillRect(v[0] > 0 ? l : l + w * (1 - k), v[1] - SWEEP_H, w * k, SWEEP_H * 2);
      g.lineStyle(3, 0xc26bff, 0.9); g.lineBetween(l, v[1] - SWEEP_H, l + w, v[1] - SWEEP_H); g.lineBetween(l, v[1] + SWEEP_H, l + w, v[1] + SWEEP_H);
      for (let i = 0; i < 9; i++) { const cx = l + ((i * 135 + (time / 4) * v[0]) % w + w) % w; g.lineStyle(5, 0xf1d6ff, 0.45); g.lineBetween(cx - 10 * v[0], v[1] - 18, cx + 8 * v[0], v[1]); g.lineBetween(cx + 8 * v[0], v[1], cx - 10 * v[0], v[1] + 18); }
      return;
    }
    case 'fall': for (let i = 0; i < fallCount(m); i++) { const f = fallAt(m, i), r = v[1] ? BIG_R : FALL_R; if (t < f.at) warn(g, f.x, f.y, r, t / f.at); else if (t - f.at < 420) crater(g, f.x, f.y, r * 0.8, 1 - (t - f.at) / 420); } return;
    case 'stomp': if (t < STOMP_MS) warn(g, v[0], v[1], STOMP_R, t / STOMP_MS); else crest(g, v[0], v[1], STOMP_R * Math.min(1, (t - STOMP_MS) / 120), 1 - (t - STOMP_MS) / 300); return;
    case 'ring': { if (t < v[2]) { warn(g, v[0], v[1], 40, t / v[2]); return; } const r = (t - v[2]) * RING_SPEED; crest(g, v[0], v[1], r, 1 - (r / v[3]) ** 4); return; }
    case 'laser': if (t < LASER_MS) { const k = t / LASER_MS, c = Math.cos(v[2]), n = Math.sin(v[2]); g.lineStyle(2 + k * 24, 0x8a24e0, 0.1 + k * 0.14); g.lineBetween(v[0], v[1], v[0] + c * 1300, v[1] + n * 1300); g.lineStyle(2, 0xe6b0ff, 0.4 + k * 0.5); g.lineBetween(v[0], v[1], v[0] + c * 1300, v[1] + n * 1300); } return;
    default: return;
  }
}

function crater(g: G, x: number, y: number, r: number, a: number): void {
  g.fillStyle(0x120a1c, 0.6 * a); g.fillEllipse(x, y, r * 2, r * 1.6); g.lineStyle(3, 0x8a3cf0, 0.8 * a);
  for (let i = 0; i < 9; i++) { const q = i * 0.698 + 0.2; g.lineBetween(x + Math.cos(q) * r * 0.4, y + Math.sin(q) * r * 0.3, x + Math.cos(q + 0.12) * r * 1.25, y + Math.sin(q + 0.12) * r); }
}

export function drawMoveAir(g: G, m: Move, time: number): void {
  const { v, t } = m;
  switch (m.k) {
    case 'fall': for (let i = 0; i < fallCount(m); i++) {
      const f = fallAt(m, i), left = f.at - t;
      if (left < 0 || left > 520) continue;
      const y = f.y - left * 1.5, s = v[1] ? 40 : 21, a = time / 130 + i;
      g.lineStyle(s * 0.9, 0x6a1ac0, 0.2); g.lineBetween(f.x, y, f.x, y - 90);
      const pts = (p: number): Phaser.Math.Vector2[] => [0, 1, 2, 3, 4, 5, 6].map((k) => new Phaser.Math.Vector2(f.x + Math.cos(a + k * 0.897) * (s * (k % 2 ? 0.82 : 1) + p), y + Math.sin(a + k * 0.897) * (s * (k % 2 ? 0.86 : 1) + p)));
      g.fillStyle(INK, 1); g.fillPoints(pts(4), true); g.fillStyle(0x4d4560, 1); g.fillPoints(pts(0), true); g.fillStyle(0x7a7092, 0.8); g.fillCircle(f.x - s * 0.25, y - s * 0.3, s * 0.35); g.lineStyle(2.4, GLOW, 0.9); g.lineBetween(f.x - s * 0.5, y, f.x + s * 0.4, y + s * 0.3);
    } return;
    case 'bolt': { if (m.landed) return; const b = boltAt(m), R = v[4] > 20 ? 14 : 10, c = Math.cos(v[2]), n = Math.sin(v[2]); g.fillStyle(0x7c22e0, 0.3); g.fillCircle(b.x, b.y, R * 1.9); g.fillStyle(0x7c22e0, 0.5); g.fillTriangle(b.x - n * R, b.y + c * R, b.x + n * R, b.y - c * R, b.x - c * R * 4, b.y - n * R * 4); g.fillStyle(INK, 1); g.fillCircle(b.x, b.y, R + 2); g.fillStyle(0xb44dff, 1); g.fillCircle(b.x, b.y, R); g.fillStyle(0xffffff, 1); g.fillCircle(b.x + c * 2, b.y + n * 2, R * 0.45); return; }
    case 'laser': {
      if (t < LASER_MS || t > LASER_MS + LASER_ON) return;
      const k = 1 - (t - LASER_MS) / LASER_ON, x1 = v[0] + Math.cos(v[2]) * 1300, y1 = v[1] + Math.sin(v[2]) * 1300, j = 1 + Math.sin(time / 18) * 0.14;
      for (const [w, c, a] of [[54, 0x6a14c0, 0.3], [34, 0xa94dff, 0.65], [15, 0xffffff, 0.95]] as const) { g.lineStyle(w * k * j, c, a); g.lineBetween(v[0], v[1], x1, y1); }
      return;
    }
    case 'bite': { const a = t - BITE_MS; if (a < 0 || a > 180) return; const k = a / 180, bx = v[0] + Math.cos(v[2]) * 32, by = v[1] + Math.sin(v[2]) * 32; for (let i = -1; i <= 1; i++) { const q = v[2] + Math.PI / 2, ox = Math.cos(v[2]) * i * 11, oy = Math.sin(v[2]) * i * 11; g.lineStyle(5 * (1 - k), i ? 0xb44dff : 0xffffff, 1 - k * 0.5); g.lineBetween(bx + ox - Math.cos(q) * 26, by + oy - Math.sin(q) * 26, bx + ox + Math.cos(q) * 26 * (k * 2 - 0.5), by + oy + Math.sin(q) * 26 * (k * 2 - 0.5)); } return; }
    default: return;
  }
}

// ── The party ──────────────────────────────────────────────────────────

/** Earth's purple forcefield, over everybody it covers. */
export function drawForcefield(g: G, x: number, y: number, r: number, k: number, t: number): void {
  const s = t / 1000, a = 0.35 + k * 0.5;
  g.fillStyle(0x9a3cff, 0.05 + k * 0.05); g.fillCircle(x, y, r); g.lineStyle(7, 0x7a22e0, a * 0.35); g.strokeCircle(x, y, r); g.lineStyle(2.4, 0xd9a6ff, a); g.strokeCircle(x, y, r - 2);
  g.lineStyle(3.5, 0xffffff, a * 0.7); g.beginPath(); g.arc(x, y, r - 8, -2.5, -1.7); g.strokePath();
  for (let i = 0; i < 9; i++) { const q = i * 0.698 + s * 0.25; hexagon(g, x + Math.cos(q) * r * 0.8, y + Math.sin(q) * r * 0.8, 12, 0xc78bff, a * (0.25 + 0.3 * Math.max(0, Math.sin(s * 2 + i * 1.7)))); }
}

/** What Lightning has soaked up, worn. */
export function drawCharge(g: G, x: number, y: number, n: number, t: number): void {
  if (n < 1) return;
  const k = Math.min(1, n / 60), s = t / 1000, arcs = 2 + Math.round(k * 7);
  for (let i = 3; i > 0; i--) { g.fillStyle(0x9a3cff, 0.03 + k * 0.06); g.fillCircle(x, y, 24 + i * (6 + k * 9)); }
  for (let i = 0; i < arcs; i++) { const a = (i / arcs) * 6.283 + s * (1.5 + k), r = 26 + k * 10; let px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; g.lineStyle(1.4 + k * 1.6, i % 2 ? 0xffffff : 0xcf8bff, 0.5 + k * 0.45); g.beginPath(); g.moveTo(px, py); for (let j = 1; j < 4; j++) { const q = a + j * 0.2, o = r + Math.sin(s * 27 + i * 4 + j * 9) * (5 + k * 7); px = x + Math.cos(q) * o; py = y + Math.sin(q) * o; g.lineTo(px, py); } g.strokePath(); }
}

/** Void energy coming off somebody: Subterfuge's ultimate, or whoever the heart has. */
export function drawVoidWisps(g: G, x: number, y: number, k: number, t: number, dark = false): void {
  const s = t / 1000;
  for (let i = 0; i < 9; i++) { const p = (s * 0.9 + i * 0.113) % 1, a = i * 2.4, px = x + Math.sin(a + s * 2) * (24 - p * 12), py = y + 18 - p * 66; g.fillStyle(dark ? INK : 0x7c22e0, (1 - p) * 0.75 * k); g.fillCircle(px, py, 9 * (1 - p) + 1.5); g.fillStyle(0xc77dff, (1 - p) * 0.8 * k); g.fillCircle(px, py, 3.6 * (1 - p)); }
  g.lineStyle(3, 0xc77dff, 0.5 * k); g.strokeEllipse(x, y + 20, 62 + Math.sin(s * 5) * 5, 22);
}

/** The heart, riding somebody: horns, a slit eye in the chest, and a chain. */
export function drawPossessed(g: G, x: number, y: number, t: number, stun: number): void {
  const s = t / 1000;
  drawVoidWisps(g, x, y, 1, t, true);
  for (const d of [-1, 1]) taper(g, x + d * 9, y - 17, x + d * 27, y - 30, x + d * 11, y - 50, 11, 1.4, 0x170b2b, 0xb44dff, 2);
  g.fillStyle(0x12041f, 0.55); g.fillCircle(x, y, 20);
  eye(g, x, y + 5, 10 + Math.max(0, Math.sin(s * 5.5)) ** 6 * 4, stun > 0 ? 0.35 : 0.95, Math.sin(s * 3), 0, 0.4);
  for (const d of [-1, 1]) { g.fillStyle(0xe0a8ff, 1); g.fillTriangle(x + d * 3, y - 6, x + d * 12, y - 11, x + d * 11, y - 5); }
  chain(g, x, y + 12, 27, 8, true, s * 2);
}

export function drawDown(g: G, x: number, y: number, rev: number, t: number): void {
  g.lineStyle(3, 0x5a5670, 0.8); g.strokeCircle(x, y, 31); if (rev > 0) { g.lineStyle(5, 0x9dffb0, 1); g.beginPath(); g.arc(x, y, 31, -1.5708, -1.5708 + rev * 6.283); g.strokePath(); }
  const p = 0.5 + 0.5 * Math.sin(t / 240), h = y - 48; g.fillStyle(INK, 1); g.fillCircle(x, h, 12); g.fillStyle(mix(0xff5a5a, 0xffffff, p * 0.4), 1); g.fillRect(x - 2.4, h - 7, 4.8, 14); g.fillRect(x - 7, h - 2.4, 14, 4.8);
}

/** A bot's or a friend's cast, `k` 0–1 through it. */
export function drawAct(g: G, a: number, x0: number, y0: number, x1: number, y1: number, k: number, seed: number): void {
  const f = 1 - k, px = x0 + (x1 - x0) * k, py = y0 + (y1 - y0) * k, zig = (w: number, c: number, al: number): void => { g.lineStyle(w, c, al); g.beginPath(); g.moveTo(x0, y0); for (let i = 1; i < 9; i++) { const u = i / 9, o = Math.sin(seed * 9 + i * 7.3 + Math.floor(k * 5) * 3) * 15; g.lineTo(x0 + (x1 - x0) * u + o * 0.6, y0 + (y1 - y0) * u + o); } g.lineTo(x1, y1); g.strokePath(); };
  switch (a) {
    case ACT.arc: zig(9, 0xffb52a, 0.3 * f); zig(3.6, 0xffe14a, f); zig(1.4, 0xffffff, f); g.fillStyle(0xfff2a0, f); g.fillCircle(x1, y1, 13 * f); return;
    case ACT.orb: g.lineStyle(4 * f, 0xcf8bff, f); g.strokeCircle(x1, y1, 46 * f); zig(3, 0xb44dff, f); return;
    case ACT.rock: case ACT.big: { const r = a === ACT.big ? 21 : 9, h = Math.sin(k * Math.PI) * (a === ACT.big ? 60 : 24); if (k < 0.94) { g.fillStyle(INK, 1); g.fillCircle(px, py - h, r + 2.5); g.fillStyle(a === ACT.big ? 0x5b5270 : 0x8a7a68, 1); g.fillCircle(px, py - h, r); g.fillStyle(0xffffff, 0.25); g.fillCircle(px - r * 0.3, py - h - r * 0.35, r * 0.4); if (a === ACT.big) { g.lineStyle(3, GLOW, 1); g.lineBetween(px - 11, py - h - 5, px + 9, py - h + 8); } } else { g.lineStyle(4, 0xd8c9b0, 0.8); g.strokeCircle(x1, y1, r * 2.4); } return; }
    case ACT.shot: { const q = Math.min(1, k * 1.7); g.lineStyle(3, 0xff5a4a, f); g.lineBetween(x0 + (x1 - x0) * q * 0.7, y0 + (y1 - y0) * q * 0.7, x0 + (x1 - x0) * q, y0 + (y1 - y0) * q); g.lineStyle(1.2, 0xffffff, f); g.lineBetween(x0, y0, x1, y1); return; }
    case ACT.mend: case ACT.thorn: { const c = a === ACT.mend ? 0x9dff8a : 0xb8894a, an = Math.atan2(y1 - y0, x1 - x0); g.fillStyle(c, 0.3); g.fillCircle(px, py, 11); g.fillStyle(c, 1); g.fillTriangle(px + Math.cos(an) * 14, py + Math.sin(an) * 14, px + Math.cos(an + 2.5) * 8, py + Math.sin(an + 2.5) * 8, px + Math.cos(an - 2.5) * 8, py + Math.sin(an - 2.5) * 8); if (a === ACT.mend && k > 0.8) { g.lineStyle(3, 0xd8ffc8, (1 - k) * 5); g.strokeCircle(x1, y1, 14 + (k - 0.8) * 110); } return; }
    default: g.lineStyle(5 * f, 0xb8ff9a, f); g.strokeCircle(x1, y1, 20 + k * 60); for (let i = 0; i < 8; i++) { const q = i * 0.785 + k * 2; g.fillStyle(0xd8ffc8, f); g.fillCircle(x1 + Math.cos(q) * 40 * k, y1 + Math.sin(q) * 40 * k - k * 22, 4); }
  }
}

// ── The way out ────────────────────────────────────────────────────────

export function drawExit(g: G, bridge: number, broken: number, t: number): void {
  const s = t / 1000, { x, w, top } = BRIDGE, by = FLOOR.t - 26;
  // The door out: a shard-cut arch with somewhere else in it.
  g.fillStyle(INK, 1); g.fillEllipse(x, top - 16, 104, 128); g.fillStyle(0x5a10a0, 1); g.fillEllipse(x, top - 16, 96, 120); g.fillStyle(0x140a38, 1); g.fillEllipse(x, top - 16, 78, 102);
  for (let i = 0; i < 5; i++) { const k = (s * 0.4 + i / 5) % 1; g.lineStyle(3, i % 2 ? 0x8fe6ff : 0xd9a6ff, (1 - k) * 0.9); g.strokeEllipse(x, top - 16, 76 * k, 100 * k); }
  g.fillStyle(0xffffff, 0.5 + 0.3 * Math.sin(s * 3)); g.fillEllipse(x, top - 16, 16, 26);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const k = Math.min(1, Math.max(0, bridge * (n + 2) - i)), y = by - ((i + 0.5) / n) * (by - top - 24);
    if (k <= 0) continue;
    const fall = broken * broken * (240 + i * 34), tilt = broken * (i % 2 ? 26 : -22), yy = y + (1 - k) * 60 + fall, a = k * (1 - broken);
    g.fillStyle(INK, a); g.fillRect(x - w - 3, yy - 10 + tilt * 0.3, w * 2 + 6, 20); g.fillStyle(i % 2 ? 0x5d5869 : 0x6d687a, a); g.fillRect(x - w, yy - 8 + tilt * 0.3, w * 2, 14); g.fillStyle(0xffffff, 0.14 * a); g.fillRect(x - w, yy - 8 + tilt * 0.3, w * 2, 3);
    for (const d of [-1, 1]) { g.fillStyle(0xc77dff, a); g.fillCircle(x + d * (w + 4), yy, 4); g.fillStyle(0xc77dff, 0.2 * a); g.fillCircle(x + d * (w + 4), yy, 10); }
  }
}

export function drawButton(g: G, down: boolean, t: number, wanted: boolean): void {
  const { x, y, r } = BUTTON, p = 0.5 + 0.5 * Math.sin(t / 220), h = down ? 4 : 13;
  g.fillStyle(0, 0.35); g.fillEllipse(x, y + 12, r * 2.5, r * 1.1); g.fillStyle(INK, 1); g.fillEllipse(x, y + 6, r * 2.24, r * 1.3); g.fillStyle(0x4d4560, 1); g.fillEllipse(x, y + 3, r * 2.1, r * 1.18); g.fillStyle(0x6e6486, 1); g.fillEllipse(x, y, r * 2.1, r * 1.14);
  g.fillStyle(0x3d0a78, 1); g.fillEllipse(x, y - 1, r * 1.56, r * 0.86); g.fillStyle(0x7a1ad0, 1); g.fillRect(x - r * 0.72, y - h, r * 1.44, h); g.fillStyle(0x7a1ad0, 1); g.fillEllipse(x, y, r * 1.44, r * 0.8); g.fillStyle(mix(0xb44dff, 0xffffff, down ? 0 : p * 0.3), 1); g.fillEllipse(x, y - h, r * 1.44, r * 0.8); g.fillStyle(0xffffff, 0.35); g.fillEllipse(x - 6, y - h - 5, r * 0.8, r * 0.28);
  if (wanted) { g.lineStyle(3, 0xffd27a, 0.5 + p * 0.4); g.strokeEllipse(x, y + 2, r * 2.7, r * 1.6); }
}
