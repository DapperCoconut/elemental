import Phaser from 'phaser';
import { drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../elements/kits/ElementVisuals';
import { mix } from '../ui';
import { Ball, BALL_R, GOAL, KICK, PITCH, Shoot, TEAM_COLOR } from './BallTypes';

/** Everything about football that is drawn in the arena: the ground once, the ball, the nets and the kicks every frame. */

type G = Phaser.GameObjects.Graphics;
const INK = 0x0b1210, GRASS = 0x3f8f3c;
export const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** The markings, for any size of pitch: the arena's own, and the small one in the Hub. */
export function drawLines(g: G, x: number, y: number, w: number, h: number, k: number): void {
  const line = (a: number): void => { g.lineStyle(3.2 * k, 0xf4fbf0, a); }, box = (bw: number, bh: number): void => { g.strokeRect(x, y + h / 2 - bh / 2, bw, bh); g.strokeRect(x + w - bw, y + h / 2 - bh / 2, bw, bh); };
  line(0.88);
  g.strokeRoundedRect(x, y, w, h, 82 * k);
  g.lineBetween(x + w / 2, y, x + w / 2, y + h);
  g.strokeCircle(x + w / 2, y + h / 2, 82 * k);
  box(148 * k, 320 * k); box(64 * k, 224 * k);
  g.fillStyle(0xf4fbf0, 0.95); g.fillCircle(x + w / 2, y + h / 2, 5 * k);
  for (const s of [-1, 1]) { const px = x + w / 2 + s * (w / 2 - 108 * k); g.fillCircle(px, y + h / 2, 4 * k); g.beginPath(); g.arc(px, y + h / 2, 62 * k, s < 0 ? -0.86 : Math.PI - 0.86, s < 0 ? 0.86 : Math.PI + 0.86); g.strokePath(); }
}

/** Night, a full stand, floodlights, and the grass. */
export function paintGround(scene: Phaser.Scene, W: number, H: number): void {
  const g = scene.make.graphics({}, false), { l, r, t, b, cy } = PITCH;
  g.fillStyle(0x0d1524, 1); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 8; i++) { g.fillStyle(0x2a4468, 0.07); g.fillEllipse(W / 2, 60, 1300 - i * 130, 260 - i * 22); }
  // The stand: steps, rails, and everybody who came.
  for (let row = 0; row < 4; row++) {
    const y = 34 + row * 27;
    g.fillStyle(mix(0x26303f, 0x46566c, row / 4), 1); g.fillRect(0, y, W, 28);
    g.fillStyle(0xffffff, 0.1); g.fillRect(0, y, W, 2.5); g.fillStyle(0, 0.25); g.fillRect(0, y + 21, W, 7);
    for (let i = 0; i < 44; i++) {
      const k = hash(row * 71 + i), x = 14 + i * 27.6 + (row % 2) * 13 + hash(i + row * 9) * 5;
      if (k < 0.16) { g.fillStyle(0x1c2533, 1); g.fillRoundedRect(x - 9, y + 6, 18, 13, 3); continue; }
      const scarf = x < W / 2 ? TEAM_COLOR[0] : TEAM_COLOR[1], c = [0xd98a4a, 0x8a6ad0, 0x5ab07a, 0xc8b05a, 0x7a9ac0, 0xc86a8a][Math.floor(hash(i * 3 + row) * 6)], rr = 9.5 + k * 2;
      drawCritterOrb(g, x, y + 8, rr, c, 1); drawCritterEyes(g, x, y + 7, rr, Math.PI / 2 + (W / 2 - x) / 900, 1); drawCritterGlint(g, x, y + 8, rr, 0.8);
      g.fillStyle(mix(scarf, 0, 0.3), 1); g.fillRoundedRect(x - rr * 0.8, y + 13, rr * 1.6, 5.4, 2.5); g.fillStyle(scarf, 1); g.fillRoundedRect(x - rr * 0.8, y + 13, rr * 1.6, 3.4, 1.6);
      if (k > 0.86) { g.lineStyle(2, 0x9a7a50, 1); g.lineBetween(x + 10, y + 12, x + 13, y - 13); g.fillStyle(scarf, 1); g.fillTriangle(x + 13, y - 13, x + 27, y - 8, x + 12.5, y - 3); }
    }
  }
  // Ground outside the boards.
  g.fillStyle(0x24482a, 1); g.fillRect(0, 142, W, H - 142);
  for (let i = 0; i < 360; i++) { g.lineStyle(1.3, hash(i) > 0.5 ? 0x34653a : 0x1b3a20, 0.8); const x = hash(i + 3) * W, y = 150 + hash(i + 900) * (H - 150); g.lineBetween(x, y, x + 1.5, y - 6); }
  // Boards along the far side, each a plain painted panel.
  const ads = [0x2f6fb8, 0xc8483e, 0xd8a83a, 0x3f9a6a, 0x7a55b8, 0xd0d6dc];
  for (let i = 0; i < 12; i++) {
    const x = i * 100, c = ads[(i * 5) % 6];
    g.fillStyle(INK, 1); g.fillRect(x, 138, 100, 25); g.fillStyle(c, 1); g.fillRect(x + 2, 140, 96, 19); g.fillStyle(0xffffff, 0.22); g.fillRect(x + 2, 140, 96, 4); g.fillStyle(0, 0.2); g.fillRect(x + 2, 154, 96, 5);
    const lc = mix(c, 0xffffff, 0.75);
    g.fillStyle(lc, 0.95);
    if (i % 3 === 0) for (let k = 0; k < 5; k++) g.fillTriangle(x + 18 + k * 14, 155, x + 25 + k * 14, 143, x + 32 + k * 14, 155);
    else if (i % 3 === 1) for (let k = 0; k < 4; k++) { g.fillCircle(x + 23 + k * 18, 149, 5.6); g.fillStyle(c, 1); g.fillCircle(x + 23 + k * 18, 149, 2.6); g.fillStyle(lc, 0.95); }
    else { g.fillRoundedRect(x + 16, 144.5, 68, 3.6, 1.5); g.fillRoundedRect(x + 16, 150.5, 46, 3.6, 1.5); }
  }
  // The pitch, mown in stripes, worn where people stand most.
  g.fillStyle(mix(GRASS, 0, 0.3), 1); g.fillRoundedRect(l - 26, t - 6, r - l + 52, b - t + 24, 92);
  const cols = 10, cw = (r - l) / cols;
  g.fillStyle(GRASS, 1); g.fillRoundedRect(l - 14, t - 4, r - l + 28, b - t + 14, 88);
  for (let i = 0; i < cols; i += 2) {
    const x = l + i * cw, edge = i === 0;
    g.fillStyle(0x57ab4c, 0.62);
    if (edge) g.fillRoundedRect(x, t, cw, b - t, { tl: 80, bl: 80, tr: 0, br: 0 }); else g.fillRect(x, t, cw, b - t);
  }
  for (let i = 0; i < 1500; i++) {
    const x = l + hash(i + 40) * (r - l), y = t + 6 + hash(i + 4100) * (b - t - 10);
    g.lineStyle(1.1, hash(i) > 0.5 ? 0x7cc866 : 0x2c6e2c, 0.4); g.lineBetween(x, y, x - 1.4, y - 5); if (i % 3 === 0) g.lineBetween(x + 2, y, x + 3.6, y - 4);
  }
  for (const [x, y, w] of [[l + 34, cy, 90], [r - 34, cy, 90], [PITCH.cx, cy, 78]]) for (let i = 0; i < 26; i++) { g.fillStyle(0x9a8a50, 0.09); g.fillEllipse(x + (hash(i + x) - 0.5) * w, y + (hash(i + 77 + x) - 0.5) * w * 1.5, 26 + hash(i) * 20, 13); }
  drawLines(g, l, t, r - l, b - t, 1);
  // Corner flags.
  for (const [x, y] of [[l + 22, t + 22], [r - 22, t + 22], [l + 22, b - 22], [r - 22, b - 22]]) { g.fillStyle(0, 0.3); g.fillEllipse(x + 4, y + 1, 14, 5); g.lineStyle(3, INK, 1); g.lineBetween(x, y, x, y - 30); g.lineStyle(1.6, 0xf0e8d0, 1); g.lineBetween(x, y, x, y - 30); g.fillStyle(0xffd23a, 1); g.fillTriangle(x, y - 30, x + 16, y - 25, x, y - 19); }
  // Behind each goal: a dark bed for the net.
  for (const s of [-1, 1]) { const x = s < 0 ? l - GOAL.deep : r, h = GOAL.half; g.fillStyle(0, 0.34); g.fillRoundedRect(x - 5, cy - h - 5, GOAL.deep + 10, h * 2 + 16, 10); g.fillStyle(0x2f6a30, 1); g.fillRect(x, cy - h, GOAL.deep, h * 2); }
  // Floodlight pools.
  for (const x of [170, 1030]) for (let i = 0; i < 6; i++) { g.fillStyle(0xfffbe0, 0.018); g.fillEllipse(x, 330, 720 - i * 90, 560 - i * 70); }
  for (const x of [40, 1160]) {
    g.lineStyle(8, INK, 1); g.lineBetween(x, 150, x, 26); g.lineStyle(4, 0x6a7686, 1); g.lineBetween(x, 150, x, 26);
    g.fillStyle(INK, 1); g.fillRoundedRect(x - 32, 6, 64, 30, 5); for (let i = 0; i < 8; i++) { g.fillStyle(0xfffbe6, 1); g.fillCircle(x - 23 + (i % 4) * 15.4, 14 + Math.floor(i / 4) * 14, 5.6); g.fillStyle(0xfff6c0, 0.1); g.fillCircle(x - 23 + (i % 4) * 15.4, 14 + Math.floor(i / 4) * 14, 22); }
  }
  scene.add.renderTexture(0, 0, W, H).setOrigin(0).setDepth(-50).draw(g);
  g.destroy();
}

// ── The goals ──────────────────────────────────────────────────────────

/** Net and frame, over whatever is in it. `push`: how hard the net has just been hit, and where. */
export function drawGoal(g: G, side: -1 | 1, push: number, at: number, color: number, k = 1, ox?: number, oy?: number): void {
  const x0 = ox ?? (side < 0 ? PITCH.l : PITCH.r), cy = oy ?? PITCH.cy, h = GOAL.half * k, deep = GOAL.deep * k * side, P = (u: number, v: number): [number, number] => {
    const y = cy - h + v * h * 2, near = Math.exp(-Math.pow((y - at) / (34 * k), 2)) * push * 16 * k * side;
    return [x0 + u * deep + near * u, y + (v - 0.5) * -6 * k * u];
  };
  g.lineStyle(1.3 * Math.max(0.7, k), 0xf4f8ff, 0.62);
  const n = k < 0.6 ? 7 : 13, m = k < 0.6 ? 3 : 5;
  for (let i = 0; i <= n; i++) { g.beginPath(); for (let j = 0; j <= m; j++) { const [x, y] = P(j / m, i / n); if (j) g.lineTo(x, y); else g.moveTo(x, y); } g.strokePath(); }
  for (let j = 1; j <= m; j++) { g.beginPath(); for (let i = 0; i <= n; i++) { const [x, y] = P(j / m, i / n); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.strokePath(); }
  const bar = (w: number, c: number): void => { g.lineStyle(w * k, c, 1); const a = P(1, 0), b = P(1, 1); g.beginPath(); g.moveTo(x0, cy - h); g.lineTo(a[0], a[1]); g.moveTo(b[0], b[1]); g.lineTo(x0, cy + h); g.strokePath(); };
  bar(5, INK); bar(2.6, 0xb8c2cc);
  // The crossbar, seen from above: its shadow on the grass and the bar over it, in the colours of whoever guards it.
  g.lineStyle(7 * k, 0, 0.2); g.lineBetween(x0 - side * 5 * k, cy - h, x0 - side * 5 * k, cy + h);
  g.lineStyle(9 * k, INK, 1); g.lineBetween(x0, cy - h, x0, cy + h); g.lineStyle(5.4 * k, 0xf6f9fc, 1); g.lineBetween(x0, cy - h, x0, cy + h);
  for (let i = 0; i < 6; i++) { g.lineStyle(5.4 * k, color, 1); const y = cy - h + (h * 2 * (i + 0.28)) / 6; g.lineBetween(x0, y, x0, y + (h * 2 * 0.44) / 6); }
  for (const s of [-1, 1]) { const y = cy + s * h; g.fillStyle(INK, 1); g.fillCircle(x0, y, 10 * k); g.fillStyle(0xf6f9fc, 1); g.fillCircle(x0, y, 7.6 * k); g.fillStyle(0xaab6c2, 1); g.fillCircle(x0 + 1.4 * k, y + 1.6 * k, 4.8 * k); g.fillStyle(0xffffff, 1); g.fillCircle(x0 - 1.6 * k, y - 1.8 * k, 2.6 * k); }
}

/** A shootout's keeper: a sprung board painted like one, sliding in the goalmouth. */
export function drawKeeper(g: G, s: Shoot, color: number, time: number): void {
  const x = PITCH.r - 10, y = s.ky, h = s.kh;
  g.lineStyle(6, INK, 1); g.lineBetween(x + 3, PITCH.cy - GOAL.half + 6, x + 3, PITCH.cy + GOAL.half - 6); g.lineStyle(3, 0x8a96a4, 1); g.lineBetween(x + 3, PITCH.cy - GOAL.half + 6, x + 3, PITCH.cy + GOAL.half - 6);
  g.fillStyle(0, 0.3); g.fillRoundedRect(x - 7, y - h + 4, 20, h * 2, 8);
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 10, y - h - 2, 20, h * 2 + 4, 9); g.fillStyle(mix(color, 0, 0.25), 1); g.fillRoundedRect(x - 8, y - h, 16, h * 2, 8); g.fillStyle(color, 1); g.fillRoundedRect(x - 8, y - h, 10, h * 2, 5); g.fillStyle(0xffffff, 0.3); g.fillRoundedRect(x - 7, y - h + 3, 3, h * 2 - 6, 1.5);
  for (const d of [-1, 1]) { const gy = y + d * (h - 5) + Math.sin(time / 160 + d) * 1.5; g.fillStyle(INK, 1); g.fillCircle(x - 8, gy, 9.5); g.fillStyle(0xf2f2ea, 1); g.fillCircle(x - 8, gy, 7.6); g.fillStyle(0x3a4450, 1); for (let i = -1; i <= 1; i++) g.fillRect(x - 14, gy + i * 3.4 - 0.6, 5, 1.2); }
  drawCritterOrb(g, x - 3, y, 13, color, 1); drawCritterEyes(g, x - 3, y, 13, Math.PI, 1, { brow: 0.7 }); drawCritterGlint(g, x - 3, y, 13, 1);
}

// ── The ball ───────────────────────────────────────────────────────────

const PHI = (1 + Math.sqrt(5)) / 2;
/** The twelve black patches of a football, and which of them are neighbours. */
const PATCH: number[][] = [];
for (const a of [-1, 1]) for (const b of [-PHI, PHI]) for (const v of [[0, a, b], [a, b, 0], [b, 0, a]]) { const n = Math.hypot(...v); PATCH.push(v.map((q) => q / n)); }
const NEXT = PATCH.map((p, i) => PATCH.map((_, j) => j).filter((j) => j !== i && Math.hypot(p[0] - PATCH[j][0], p[1] - PATCH[j][1], p[2] - PATCH[j][2]) < 1.1));

/** Which way up the ball is: three rows of a rotation, turned as it rolls. */
export class Roll {
  m = [1, 0, 0, 0, 0.94, -0.34, 0, 0.34, 0.94];
  turn(dx: number, dy: number, r: number): void {
    const d = Math.hypot(dx, dy);
    if (d < 0.01) return;
    // Rolling to the right turns it about the axis pointing down the screen.
    const a = Math.min(1.2, d / r), ux = -dy / d, uy = dx / d, c = Math.cos(a), s = Math.sin(a), k = 1 - c, q = [c + ux * ux * k, ux * uy * k, uy * s, ux * uy * k, c + uy * uy * k, -ux * s, -uy * s, ux * s, c], m = this.m, o = new Array<number>(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = q[i * 3] * m[j] + q[i * 3 + 1] * m[3 + j] + q[i * 3 + 2] * m[6 + j];
    this.m = o;
  }
  at(v: number[]): [number, number, number] { const m = this.m; return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
}

export function drawFootball(g: G, x: number, y: number, r: number, roll: Roll): void {
  g.fillStyle(INK, 1); g.fillCircle(x, y, r + 1.8); g.fillStyle(0xc6ccd4, 1); g.fillCircle(x, y, r); g.fillStyle(0xeef1f4, 1); g.fillCircle(x - r * 0.08, y - r * 0.1, r * 0.89); g.fillStyle(0xffffff, 1); g.fillCircle(x - r * 0.18, y - r * 0.22, r * 0.68);
  const pts = PATCH.map((p) => roll.at(p)), S = (v: number[]): [number, number] => { const n = Math.hypot(v[0], v[1], v[2]); return [x + (v[0] / n) * r * 0.97, y + (v[1] / n) * r * 0.97]; };
  if (r > 7) {
    g.lineStyle(Math.max(0.8, r * 0.07), 0x7f8894, 0.95);
    for (let i = 0; i < 12; i++) for (const j of NEXT[i]) if (j > i) { const a = pts[i], b = pts[j], u = a.map((v, k) => v + (b[k] - v) / 3), w = b.map((v, k) => v + (a[k] - v) / 3); if (u[2] > 0.02 && w[2] > 0.02) { const p = S(u), q = S(w); g.lineBetween(p[0], p[1], q[0], q[1]); } }
  }
  for (let i = 0; i < 12; i++) {
    const p = pts[i];
    if (p[2] < -0.12) continue;
    // Its five corners, in order round it. Those just out of sight are brought to the rim.
    const ring = NEXT[i].map((j) => p.map((v, k) => v + (pts[j][k] - v) / 3)), ax = Math.abs(p[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], e = cross(ax, p), f = cross(p, e);
    ring.sort((a, b) => Math.atan2(dot(a, f), dot(a, e)) - Math.atan2(dot(b, f), dot(b, e)));
    if (!ring.some((v) => v[2] > 0)) continue;
    g.fillStyle(0x1c222b, 1); g.fillPoints(ring.map((v) => { const q = S(v[2] < 0 ? [v[0], v[1], 0] : v); return new Phaser.Math.Vector2(q[0], q[1]); }), true);
  }
  g.fillStyle(0, 0.13); g.beginPath(); g.arc(x, y, r * 0.99, 0.1, 2.2); g.closePath(); g.fillPath();
  g.fillStyle(0xffffff, 0.6); g.fillEllipse(x - r * 0.36, y - r * 0.46, r * 0.42, r * 0.24);
}
const cross = (a: number[], b: number[]): number[] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: number[], b: number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** What is being done to the ball, round it: a frost of slow, or pins holding it down with what is waiting to be let go. */
export function drawHeld(g: G, b: Ball, time: number): void {
  const s = time / 1000;
  if (b.slow < 0.97) { const a = 1 - b.slow; g.lineStyle(3, 0x9fdcff, 0.3 + a * 0.6); g.strokeCircle(b.x, b.y, BALL_R + 6); for (let i = 0; i < 6; i++) { const q = i * 1.047 + s * 0.7, x = b.x + Math.cos(q) * (BALL_R + 7), y = b.y + Math.sin(q) * (BALL_R + 7); g.fillStyle(0xe2f6ff, 0.4 + a * 0.6); g.fillTriangle(x + Math.cos(q) * 7, y + Math.sin(q) * 7, x - Math.sin(q) * 3.4, y + Math.cos(q) * 3.4, x + Math.sin(q) * 3.4, y - Math.cos(q) * 3.4); } }
  if (b.held <= 0) return;
  for (let i = 0; i < 4; i++) { const q = i * 1.571 + 0.785, x = b.x + Math.cos(q) * (BALL_R + 10), y = b.y + Math.sin(q) * (BALL_R + 10); g.lineStyle(5, INK, 0.9); g.lineBetween(b.x + Math.cos(q) * BALL_R * 0.8, b.y + Math.sin(q) * BALL_R * 0.8, x, y); g.lineStyle(2.4, 0xffd66a, 1); g.lineBetween(b.x + Math.cos(q) * BALL_R * 0.8, b.y + Math.sin(q) * BALL_R * 0.8, x, y); g.fillStyle(INK, 1); g.fillCircle(x, y, 5); g.fillStyle(0xffe9a6, 1); g.fillCircle(x, y, 3.2); }
  const v = Math.hypot(b.bx, b.by);
  if (v > 40) { const a = Math.atan2(b.by, b.bx), n = 34 + v * 0.07, x = b.x + Math.cos(a) * n, y = b.y + Math.sin(a) * n; g.lineStyle(7, INK, 0.8); g.lineBetween(b.x + Math.cos(a) * 28, b.y + Math.sin(a) * 28, x, y); g.lineStyle(4, 0xffb03a, 1); g.lineBetween(b.x + Math.cos(a) * 28, b.y + Math.sin(a) * 28, x, y); g.fillStyle(0xffb03a, 1); g.fillTriangle(x + Math.cos(a) * 12, y + Math.sin(a) * 12, x - Math.sin(a) * 8, y + Math.cos(a) * 8, x + Math.sin(a) * 8, y - Math.cos(a) * 8); }
}

// ── Kicks ──────────────────────────────────────────────────────────────

export const KICK_MS = [210, 330, 620, 480, 420, 300];
export function drawKick(g: G, a: number, x0: number, y0: number, x1: number, y1: number, k: number, c: number, seed: number): void {
  const f = 1 - k, dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, lite = mix(c, 0xffffff, 0.6);
  const bolt = (r: number, bend: number): void => {
    const q = Math.min(1, k * 1.5), P = (u: number): [number, number] => [x0 + dx * u - uy * Math.sin(u * Math.PI) * bend, y0 + dy * u + ux * Math.sin(u * Math.PI) * bend];
    if (q < 1) { for (let i = 5; i >= 0; i--) { const u = Math.max(0, q - i * 0.055), [x, y] = P(u); g.fillStyle(i ? c : INK, i ? 0.5 - i * 0.08 : 1); g.fillCircle(x, y, r * (1 - i * 0.12) + (i ? 0 : 2)); } const [x, y] = P(q); g.fillStyle(c, 1); g.fillCircle(x, y, r); g.fillStyle(lite, 1); g.fillCircle(x - r * 0.25, y - r * 0.25, r * 0.5); } else {
      const e = (k - 0.667) * 3; g.lineStyle(4 * (1 - e), lite, 1 - e); g.strokeCircle(x1, y1, r + e * 24); for (let i = 0; i < 7; i++) { const w = i * 0.9 + seed * 6; g.lineStyle(3 * (1 - e), c, 1 - e); g.lineBetween(x1 + Math.cos(w) * (r + e * 14), y1 + Math.sin(w) * (r + e * 14), x1 + Math.cos(w) * (r + 8 + e * 30), y1 + Math.sin(w) * (r + 8 + e * 30)); }
    }
  };
  switch (a) {
    case KICK.shot: bolt(7.5, 0); return;
    case KICK.big: bolt(15, 0); g.lineStyle(3 * f, lite, f); g.strokeCircle(x0, y0, 26 + k * 46); return;
    case KICK.curve: bolt(9, 34 * (seed < 0.5 ? -1 : 1)); return;
    case KICK.slow: for (let i = 0; i < 3; i++) { const q = (k * 1.4 + i * 0.2) % 1; g.lineStyle(4 * (1 - q), mix(c, 0x9fdcff, 0.5), f); g.strokeCircle(x1, y1, 16 + q * 60); } for (let i = 0; i < 8; i++) { const w = i * 0.785 + seed; g.fillStyle(0xdff5ff, f); g.fillCircle(x1 + Math.cos(w) * 44 * f, y1 + Math.sin(w) * 44 * f, 3.4); } return;
    case KICK.stun: for (const [w, col] of [[8, c], [3, 0xffffff]] as const) { g.lineStyle(w * f, col, f); g.beginPath(); g.moveTo(x0, y0); for (let i = 1; i < 8; i++) { const u = i / 8, o = (hash(i + seed * 50 + Math.floor(k * 6)) - 0.5) * 30; g.lineTo(x0 + dx * u - uy * o, y0 + dy * u + ux * o); } g.lineTo(x1, y1); g.strokePath(); } return;
    default: g.lineStyle(9 * f, INK, 0.5 * f); g.lineBetween(x0, y0, x1, y1); g.lineStyle(5 * f, c, f); g.lineBetween(x0, y0, x1, y1); for (let i = 0; i < 6; i++) { const u = 1 - ((k * 1.6 + i / 6) % 1); g.fillStyle(lite, f); g.fillCircle(x0 + dx * u, y0 + dy * u, 4); }
  }
}
