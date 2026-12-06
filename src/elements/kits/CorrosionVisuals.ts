import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/** Corrosion's palette. Every draw takes a `ColorFn` so a skin can recolour it. */
export const CR = {
  brass: 0xb08a3e,
  brassLit: 0xe0c27a,
  brassDark: 0x5e4620,
  rust: 0xb5562a,
  rustLit: 0xd8783e,
  rustDark: 0x6a2c14,
  verd: 0x3e8a80,
  verdLit: 0x7cc4b4,
  verdDark: 0x1f4a44,
  iron: 0x4a4f55,
  ironLit: 0x7a8288,
  ironDark: 0x202428,
  glass: 0x16323c,
  glassLit: 0x8fd0e0,
  barnacle: 0xe6dcc4,
  barnacleDark: 0x9a8f78,
  water: 0x2f7f9a,
  waterDeep: 0x1a4a5e,
  waterLit: 0x9ee0f0,
  brackish: 0x5f8f6a,
  foam: 0xeef8f4,
  mine: 0x262a2c,
  mineLit: 0x5a6064,
  lamp: 0xff4030,
  plate: 0x8a8f94,
  plateLit: 0xc8ccd0,
  plateDark: 0x44484c,
};

export type CorrosionColorFn = ColorFn;

const CORROSION_AVATAR: AvatarSpec = {
  hands: [
    { r: 6.8, color: CR.ironDark, alpha: 1 },
    { r: 5.6, color: CR.iron, alpha: 1, ox: -0.3, oy: -0.3 },
    { r: 2.2, color: CR.rust, alpha: 0.85, ox: 1.6, oy: 1.4 },
    { r: 1.6, color: CR.ironLit, alpha: 0.9, ox: -1.8, oy: -1.9 },
  ],
  eyeWhite: 0xf2fbff,
  eyePupil: 0x102830,
  squash: { div: 16, x: 0.3, y: 0.2 },
};

/** Fixed barnacle spots on the helmet, as (angle, distance from centre, size). */
const BARNACLES: Array<[number, number, number]> = [
  [-2.5, 16, 2.6], [-2.2, 18, 1.8], [2.6, 15.5, 2.3], [0.5, 17, 2.0], [0.8, 15, 1.4], [1.9, 17.5, 2.4], [-0.9, 17.5, 1.6],
];
/** Rust blooms on the brass, as (angle, distance, radius). */
const RUST_SPOTS: Array<[number, number, number]> = [
  [-2.0, 13, 5], [2.3, 12, 4.4], [1.2, 15, 3.6], [-0.4, 14, 3.2], [3.0, 9, 3],
];

/**
 * A deep-sea diver in old riveted metal armour: the body is a brass helmet gone green and rusty,
 * the eyes look out through a round glass port ringed with bolts, barnacles crust the dome, an
 * air hose curls off the back and bubbles rise from the valve. Heavy iron gloves for hands.
 * No mastery (the element has none yet).
 */
export class CorrosionAvatar extends BaseAvatar {
  /** 0…1 on a cast. Decays on its own. */
  flare = 0;
  private bubbles: Array<{ x: number; y: number; r: number; born: number; life: number; drift: number }> = [];
  private bubbleAcc = 0;

  constructor(scene: Phaser.Scene, tint: CorrosionColorFn, depth = 6) {
    super(scene, tint, depth, CORROSION_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 360);
    this.bubbleAcc += delta;
    if (this.bubbleAcc > 260) {
      this.bubbleAcc = 0;
      const back = this.facing + Math.PI;
      this.bubbles.push({
        x: x + Math.cos(back) * 6 + (Math.random() - 0.5) * 4, y: y - 22,
        r: 1.4 + Math.random() * 1.8, born: this.t, life: 1 + Math.random() * 0.6, drift: (Math.random() - 0.5) * 8,
      });
    }
    this.bubbles = this.bubbles.filter((b) => this.t - b.born < b.life);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(_on: boolean): void { /* no mastery yet */ }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    g.fillStyle(col(CR.ironDark), 0.4 * alpha);
    g.fillEllipse(x, y + 21, 48, 12);
    // A damp patch the diver drips onto.
    g.fillStyle(col(CR.water), (0.12 + 0.12 * this.flare) * alpha);
    g.fillEllipse(x, y + 20, 40 + 6 * Math.sin(this.t * 2), 9);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // Verdigris tarnish washed over the lower dome.
    g.fillStyle(col(CR.verd), 0.35 * alpha);
    g.beginPath();
    g.arc(x, y + 2, 19, 0.15, Math.PI - 0.15);
    g.closePath();
    g.fillPath();
    // Rust blooms.
    for (const [a, d, r] of RUST_SPOTS) {
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      g.fillStyle(col(CR.rustDark), 0.75 * alpha);
      g.fillCircle(px, py, r);
      g.fillStyle(col(CR.rust), 0.8 * alpha);
      g.fillCircle(px - 0.6, py - 0.6, r * 0.65);
    }
    // The breastplate collar under the helmet: a riveted iron crescent.
    g.fillStyle(col(CR.ironDark), alpha);
    g.fillEllipse(x, y + 17, 34, 9);
    g.fillStyle(col(CR.iron), alpha);
    g.fillEllipse(x, y + 16, 30, 6);
    for (let i = -2; i <= 2; i++) {
      g.fillStyle(col(CR.brassLit), 0.9 * alpha);
      g.fillCircle(x + i * 6.5, y + 16 + Math.abs(i) * 0.6, 1.1);
    }
    // The glass port: a thick brass ring with bolts, dark glass behind the eyes.
    const px = x + Math.cos(this.facing) * 1.6, py = y - 4 + Math.sin(this.facing) * 1.2;
    g.fillStyle(col(CR.brassDark), alpha);
    g.fillEllipse(px, py, 34, 25);
    g.fillStyle(col(CR.brass), alpha);
    g.fillEllipse(px, py - 0.5, 31, 22);
    g.fillStyle(col(CR.glass), alpha);
    g.fillEllipse(px, py, 25, 17);
    g.fillStyle(col(CR.glassLit), 0.22 * alpha);
    g.fillEllipse(px - 5, py - 4, 9, 4);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      g.fillStyle(col(CR.brassLit), alpha);
      g.fillCircle(px + Math.cos(a) * 14.2, py + Math.sin(a) * 10, 1.3);
    }
    // A crack-free grille bar across the port, the old-fashioned kind.
    g.lineStyle(1.2, col(CR.brassDark), 0.7 * alpha);
    g.lineBetween(px - 12, py + 3.5, px + 12, py + 3.5);
    // Barnacles.
    for (const [a, d, r] of BARNACLES) {
      const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d;
      g.fillStyle(col(CR.barnacleDark), alpha);
      g.fillCircle(bx, by, r);
      g.fillStyle(col(CR.barnacle), alpha);
      g.fillCircle(bx - 0.3, by - 0.4, r * 0.75);
      g.fillStyle(col(CR.ironDark), 0.8 * alpha);
      g.fillCircle(bx - 0.2, by - 0.3, r * 0.3);
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const back = this.facing + Math.PI;
    // The air hose: off the back of the crown, curling down and away behind.
    const hx = x + Math.cos(back) * 8, hy = y - 15;
    const sway = Math.sin(this.t * 1.8) * 4;
    const ex = x + Math.cos(back) * 30 + sway, ey = y + Math.sin(back) * 14 + 6;
    const cx = x + Math.cos(back) * 24, cy = y - 30;
    const steps = 10;
    let lx = hx, ly = hy;
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      const qx = (1 - k) * (1 - k) * hx + 2 * (1 - k) * k * cx + k * k * ex;
      const qy = (1 - k) * (1 - k) * hy + 2 * (1 - k) * k * cy + k * k * ey;
      g.lineStyle(5, col(CR.ironDark), alpha * (1 - k * 0.6));
      g.lineBetween(lx, ly, qx, qy);
      g.lineStyle(3, col(i % 2 ? CR.verdDark : CR.iron), alpha * (1 - k * 0.6));
      g.lineBetween(lx, ly, qx, qy);
      lx = qx; ly = qy;
    }
    // The valve on the crown.
    g.fillStyle(col(CR.brassDark), alpha);
    g.fillRect(x - 4, y - 23, 8, 6);
    g.fillStyle(col(CR.brass), alpha);
    g.fillRect(x - 3, y - 23, 6, 4);
    g.fillStyle(col(CR.rust), alpha);
    g.fillCircle(x, y - 24, 2.6);
    // Bubbles.
    for (const b of this.bubbles) {
      const k = (this.t - b.born) / b.life;
      const bx = b.x + Math.sin(k * 6 + b.drift) * 3 + b.drift * k;
      const by = b.y - k * 34;
      g.lineStyle(1, col(CR.waterLit), (1 - k) * 0.85 * alpha);
      g.strokeCircle(bx, by, b.r * (1 + k * 0.4));
      g.fillStyle(col(CR.foam), (1 - k) * 0.6 * alpha);
      g.fillCircle(bx - b.r * 0.35, by - b.r * 0.35, b.r * 0.3);
    }
    if (this.flare > 0.01) {
      g.lineStyle(2, col(CR.waterLit), this.flare * 0.7 * alpha);
      g.strokeCircle(x, y, 24 + (1 - this.flare) * 10);
    }
  }
}

// ── The anchor and its chain ────────────────────────────────────────────────

/**
 * A big rusted ship's anchor seen from above: ring, stock, shank, two curved arms ending in
 * flukes, barnacles crusting the crown. `ang` points from the ring to the crown (the heavy end,
 * the end that leads when it flies). `speed` 0…1 adds a motion smear; `planted` drives it into
 * the floor with a ring of churned silt.
 */
export function drawAnchor(
  g: Phaser.GameObjects.Graphics, col: CorrosionColorFn, x: number, y: number, ang: number,
  speed: number, t: number, planted = 0, scale = 1,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const L = 22 * scale;
  const P = (along: number, side: number): [number, number] => [x + c * along - s * side, y + s * along + c * side];
  // Shadow.
  g.fillStyle(col(CR.ironDark), 0.35);
  g.fillEllipse(x + 3, y + 10 * scale, 40 * scale, 14 * scale);
  if (planted > 0.01) {
    g.lineStyle(3, col(CR.brackish), 0.5 * planted);
    g.strokeCircle(x, y, 30 * scale + Math.sin(t * 4) * 2);
  }
  // Motion smear behind it.
  if (speed > 0.15) {
    for (let i = 1; i <= 3; i++) {
      const [sx, sy] = P(-L * 0.4 * i * speed, 0);
      g.fillStyle(col(CR.iron), 0.12 * speed * (4 - i));
      g.fillCircle(sx, sy, 12 * scale);
    }
  }
  // Shank.
  const [rx, ry] = P(-L, 0);
  const [kx, ky] = P(L * 0.85, 0);
  g.lineStyle(7 * scale, col(CR.ironDark), 1);
  g.lineBetween(rx, ry, kx, ky);
  g.lineStyle(4.5 * scale, col(CR.iron), 1);
  g.lineBetween(rx, ry, kx, ky);
  // Stock (the crossbar near the ring).
  const [s1x, s1y] = P(-L * 0.62, -13 * scale);
  const [s2x, s2y] = P(-L * 0.62, 13 * scale);
  g.lineStyle(6 * scale, col(CR.rustDark), 1);
  g.lineBetween(s1x, s1y, s2x, s2y);
  g.lineStyle(3.5 * scale, col(CR.rust), 1);
  g.lineBetween(s1x, s1y, s2x, s2y);
  g.fillStyle(col(CR.ironDark), 1);
  g.fillCircle(s1x, s1y, 3 * scale);
  g.fillCircle(s2x, s2y, 3 * scale);
  // Ring.
  g.lineStyle(3 * scale, col(CR.ironDark), 1);
  g.strokeCircle(rx - c * 4 * scale, ry - s * 4 * scale, 5 * scale);
  g.lineStyle(1.5 * scale, col(CR.rustLit), 0.8);
  g.strokeCircle(rx - c * 4 * scale, ry - s * 4 * scale, 5 * scale);
  // Arms: two curves from the crown back toward the ring, ending in flukes.
  for (const side of [-1, 1]) {
    let lx = kx, ly = ky;
    for (let i = 1; i <= 6; i++) {
      const a = (i / 6) * 1.25;
      const along = L * 0.85 - Math.sin(a) * 4 * scale - (1 - Math.cos(a)) * 14 * scale;
      const off = side * Math.sin(a) * 17 * scale;
      const [qx, qy] = P(along, off);
      g.lineStyle(6 * scale, col(CR.ironDark), 1);
      g.lineBetween(lx, ly, qx, qy);
      g.lineStyle(3.5 * scale, col(i > 3 ? CR.rust : CR.iron), 1);
      g.lineBetween(lx, ly, qx, qy);
      lx = qx; ly = qy;
    }
    // Fluke: a spade on the arm's tip.
    const [f1x, f1y] = P(L * 0.25, side * 21 * scale);
    const [f2x, f2y] = P(L * 0.62, side * 14 * scale);
    const [f3x, f3y] = P(L * 0.15, side * 12 * scale);
    g.fillStyle(col(CR.rustDark), 1);
    g.fillTriangle(f1x, f1y, f2x, f2y, f3x, f3y);
    g.fillStyle(col(CR.rust), 0.9);
    g.fillTriangle(f1x, f1y, (f2x + f1x) / 2, (f2y + f1y) / 2, f3x, f3y);
  }
  // Crown with barnacles.
  g.fillStyle(col(CR.ironDark), 1);
  g.fillCircle(kx, ky, 5.5 * scale);
  g.fillStyle(col(CR.iron), 1);
  g.fillCircle(kx - 0.6, ky - 0.6, 4 * scale);
  for (const [al, sd, r] of [[0.2, -5, 2.2], [0.5, 4, 1.8], [-0.1, 2, 1.5]] as const) {
    const [bx, by] = P(L * al, sd * scale);
    g.fillStyle(col(CR.barnacleDark), 1);
    g.fillCircle(bx, by, r * scale);
    g.fillStyle(col(CR.barnacle), 1);
    g.fillCircle(bx - 0.3, by - 0.3, r * 0.7 * scale);
  }
  // Glint on the shank.
  const [gx, gy] = P(-L * 0.2, -1.2 * scale);
  g.lineStyle(1.2, col(CR.ironLit), 0.7);
  g.lineBetween(gx, gy, gx + c * 9 * scale, gy + s * 9 * scale);
}

/** A chain of alternating iron links from (x0,y0) to (x1,y1), sagging a little when slack. */
export function drawChain(
  g: Phaser.GameObjects.Graphics, col: CorrosionColorFn, x0: number, y0: number, x1: number, y1: number,
  slack: number, t: number,
): void {
  const d = Math.hypot(x1 - x0, y1 - y0);
  if (d < 2) return;
  const n = Math.max(3, Math.floor(d / 7));
  const nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
  const sag = slack * 10;
  let px = x0, py = y0;
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    const bend = Math.sin(k * Math.PI) * sag + Math.sin(t * 3 + k * 6) * slack * 1.5;
    const qx = x0 + (x1 - x0) * k + nx * bend;
    const qy = y0 + (y1 - y0) * k + ny * bend + Math.sin(k * Math.PI) * sag * 0.6;
    const a = Math.atan2(qy - py, qx - px);
    const mx = (px + qx) / 2, my = (py + qy) / 2;
    if (i % 2) {
      g.lineStyle(2.4, col(CR.ironDark), 1);
      g.strokeEllipse(mx, my, Math.abs(Math.cos(a)) * 6 + 3, Math.abs(Math.sin(a)) * 6 + 3);
      g.lineStyle(1, col(CR.rust), 0.9);
      g.strokeEllipse(mx, my, Math.abs(Math.cos(a)) * 6 + 3, Math.abs(Math.sin(a)) * 6 + 3);
    } else {
      g.lineStyle(2.6, col(CR.ironDark), 1);
      g.lineBetween(px, py, qx, qy);
      g.lineStyle(1.2, col(CR.ironLit), 0.8);
      g.lineBetween(px, py, qx, qy);
    }
    px = qx; py = qy;
  }
}

// ── Wild Current ────────────────────────────────────────────────────────────

/** The line being drawn: a dashed blue guide with a bead at the pen. */
export function drawCurrentGuide(g: Phaser.GameObjects.Graphics, col: CorrosionColorFn, pts: Array<{ x: number; y: number }>, t: number): void {
  if (pts.length < 2) return;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (Math.floor(i / 2 + t * 6) % 2 === 0) continue;
    g.lineStyle(6, col(CR.waterDeep), 0.35);
    g.lineBetween(a.x, a.y, b.x, b.y);
    g.lineStyle(3, col(CR.waterLit), 0.9);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }
  const e = pts[pts.length - 1];
  g.fillStyle(col(CR.foam), 0.9);
  g.fillCircle(e.x, e.y, 3.5);
  const s = pts[0];
  g.lineStyle(2, col(CR.waterLit), 0.6);
  g.strokeCircle(s.x, s.y, 7 + Math.sin(t * 8) * 1.5);
}

/**
 * The wave running along the line: everything behind the front is a fading brackish trail, the
 * front itself a rolling foam crest. `pts` is the resampled path, `head` how far along it the
 * front is (in points), `w` its half-width.
 */
export function drawCurrentWave(
  g: Phaser.GameObjects.Graphics, col: CorrosionColorFn, pts: Array<{ x: number; y: number }>, head: number, w: number, t: number, fade: number,
): void {
  const hi = Math.min(pts.length - 1, Math.floor(head));
  const tail = Math.max(0, hi - 14);
  for (let i = tail + 1; i <= hi; i++) {
    const a = pts[i - 1], b = pts[i];
    const k = (i - tail) / Math.max(1, hi - tail);
    g.lineStyle(w * 2 * (0.4 + 0.6 * k), col(CR.brackish), 0.22 * k * fade);
    g.lineBetween(a.x, a.y, b.x, b.y);
    g.lineStyle(w * 1.2 * (0.4 + 0.6 * k), col(CR.water), 0.45 * k * fade);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }
  if (hi < 1) return;
  const a = pts[Math.max(0, hi - 1)], b = pts[hi];
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = -Math.sin(ang), ny = Math.cos(ang);
  // The crest: a curved band of foam bowed forward.
  for (let j = -4; j <= 4; j++) {
    const k = j / 4;
    const bow = (1 - k * k) * 8;
    const cx = b.x + nx * k * w + Math.cos(ang) * bow;
    const cy = b.y + ny * k * w + Math.sin(ang) * bow;
    g.fillStyle(col(CR.waterDeep), 0.5 * fade);
    g.fillCircle(cx - Math.cos(ang) * 4, cy - Math.sin(ang) * 4, 6 - Math.abs(k) * 2);
    g.fillStyle(col(CR.water), 0.8 * fade);
    g.fillCircle(cx, cy, 5 - Math.abs(k) * 1.5);
    g.fillStyle(col(CR.foam), (0.7 + 0.3 * Math.sin(t * 12 + j)) * fade);
    g.fillCircle(cx + Math.cos(ang) * 2, cy + Math.sin(ang) * 2, 2.6 - Math.abs(k));
  }
}

// ── Mines, blasts, the whirlpool ────────────────────────────────────────────

/** A spiked sea mine bobbing in place: rusty iron ball, horns, a blinking lamp. */
export function drawMine(
  g: Phaser.GameObjects.Graphics, col: CorrosionColorFn, x: number, y: number, t: number, seed: number, arm: number, alpha = 1,
): void {
  const bob = Math.sin(t * 2 + seed) * 1.5;
  const cy = y + bob;
  g.fillStyle(col(CR.ironDark), 0.35 * alpha);
  g.fillEllipse(x, y + 12, 26, 7);
  g.fillStyle(col(CR.water), 0.15 * alpha);
  g.strokeCircle(x, y + 2, 15);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + seed;
    g.lineStyle(3, col(CR.ironDark), alpha);
    g.lineBetween(x + Math.cos(a) * 8, cy + Math.sin(a) * 8, x + Math.cos(a) * 14, cy + Math.sin(a) * 14);
    g.fillStyle(col(CR.mineLit), alpha);
    g.fillCircle(x + Math.cos(a) * 14, cy + Math.sin(a) * 14, 1.8);
  }
  g.fillStyle(col(CR.mine), alpha);
  g.fillCircle(x, cy, 10);
  g.fillStyle(col(CR.rustDark), 0.8 * alpha);
  g.fillCircle(x + 3, cy + 3, 4);
  g.fillStyle(col(CR.rust), 0.7 * alpha);
  g.fillCircle(x - 4, cy + 2, 2.5);
  g.fillStyle(col(CR.mineLit), 0.5 * alpha);
  g.fillCircle(x - 3, cy - 3, 3);
  const blink = arm >= 1 ? (Math.sin(t * 6 + seed * 3) > 0.3 ? 1 : 0.25) : 0.2;
  g.fillStyle(col(CR.lamp), blink * alpha);
  g.fillCircle(x, cy - 1, 2);
  if (arm < 1) {
    g.lineStyle(1.5, col(CR.waterLit), 0.6 * alpha);
    g.beginPath();
    g.arc(x, cy, 17, -Math.PI / 2, -Math.PI / 2 + arm * TAU);
    g.strokePath();
  }
}

/** A water blast: a white flash, a churning column and a ring of spray. `k` 0…1 through its life. */
export function drawBlast(g: Phaser.GameObjects.Graphics, col: CorrosionColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  const e = 1 - (1 - k) * (1 - k);
  if (k < 0.2) {
    g.fillStyle(col(CR.foam), (1 - k / 0.2) * 0.9);
    g.fillCircle(x, y, r * 0.5 * (0.5 + e));
  }
  g.fillStyle(col(CR.waterDeep), 0.35 * (1 - k));
  g.fillCircle(x, y, r * e);
  g.fillStyle(col(CR.water), 0.45 * (1 - k));
  g.fillCircle(x, y, r * e * 0.75);
  g.lineStyle(4 * (1 - k) + 1, col(CR.waterLit), 0.8 * (1 - k));
  g.strokeCircle(x, y, r * e);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + seed;
    const d = r * (0.4 + 0.8 * e) * (0.85 + 0.3 * Math.sin(seed * 7 + i));
    g.fillStyle(col(i % 3 ? CR.foam : CR.waterLit), 0.8 * (1 - k));
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d - e * 10 * Math.sin(i), 3 * (1 - k) + 1);
  }
}

/** The whirlpool: spiral arms of dark water turning round the planted anchor. `k` 0…1 fades it in and out. */
export function drawWhirlpool(g: Phaser.GameObjects.Graphics, col: CorrosionColorFn, x: number, y: number, r: number, t: number, k: number): void {
  for (let i = 5; i >= 1; i--) {
    g.fillStyle(col(i % 2 ? CR.waterDeep : CR.water), (0.05 + 0.025 * i) * k);
    g.fillCircle(x, y, r * (i / 5));
  }
  const arms = 6;
  for (let a = 0; a < arms; a++) {
    const base = (a / arms) * TAU + t * 2.6;
    let lx = x, ly = y;
    for (let i = 1; i <= 22; i++) {
      const q = i / 22;
      const ang = base + q * 3.4;
      const d = r * q;
      const px = x + Math.cos(ang) * d, py = y + Math.sin(ang) * d;
      g.lineStyle(2 + q * 5, col(q > 0.6 ? CR.waterLit : CR.water), (0.55 - q * 0.35) * k);
      g.lineBetween(lx, ly, px, py);
      lx = px; ly = py;
    }
  }
  // Foam flecks spinning on the surface.
  for (let i = 0; i < 26; i++) {
    const q = ((i * 0.37 + t * 0.3) % 1);
    const ang = i * 2.4 + t * (3.4 - q * 2);
    const d = r * (0.15 + q * 0.85);
    g.fillStyle(col(CR.foam), 0.6 * (1 - q * 0.5) * k);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 1.6 + q);
  }
  g.lineStyle(3, col(CR.waterLit), 0.45 * k);
  g.strokeCircle(x, y, r);
}

/** A metal ability plate lying on the floor (the kit puts the inscription on top as text). */
export function drawPlate(g: Phaser.GameObjects.Graphics, col: CorrosionColorFn, x: number, y: number, t: number, seed: number, flying: number): void {
  const lift = flying * 18;
  const wob = Math.sin(t * 3 + seed) * 0.08;
  g.fillStyle(col(CR.ironDark), 0.35 * (1 - flying * 0.5));
  g.fillEllipse(x, y + 12, 34, 9);
  const py = y - lift;
  const c = Math.cos(wob), s = Math.sin(wob);
  const corner = (dx: number, dy: number): [number, number] => [x + dx * c - dy * s, py + dx * s + dy * c];
  const pts = [corner(-15, -11), corner(15, -11), corner(15, 11), corner(-15, 11)];
  g.fillStyle(col(CR.plateDark), 1);
  g.fillPoints(pts.map(([px, qy]) => new Phaser.Geom.Point(px, qy + 2)), true);
  g.fillStyle(col(CR.plate), 1);
  g.fillPoints(pts.map(([px, qy]) => new Phaser.Geom.Point(px, qy)), true);
  g.lineStyle(1.5, col(CR.plateLit), 0.8);
  g.strokePoints(pts.map(([px, qy]) => new Phaser.Geom.Point(px, qy)), true);
  for (const [px, qy] of pts) {
    g.fillStyle(col(CR.brassLit), 1);
    g.fillCircle(px + (x - px) * 0.18, qy + (py - qy) * 0.18, 1.4);
  }
  g.fillStyle(col(CR.rust), 0.7);
  g.fillCircle(x + 9, py + 6, 2.5);
  // A glint sweeping across so it reads as something to grab.
  const sweep = ((t * 0.7 + seed) % 1) * 30 - 15;
  g.lineStyle(2, col(CR.foam), 0.5);
  g.lineBetween(x + sweep - 3, py - 10, x + sweep + 3, py + 10);
}

/** One plate of the rusted bar at the top of the screen. */
export function drawBarPlate(
  g: Phaser.GameObjects.Graphics, col: CorrosionColorFn, x: number, y: number, w: number, h: number,
  selected: boolean, rust: number, t: number,
): void {
  g.fillStyle(col(CR.rustDark), 0.95);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 4);
  g.fillStyle(col(selected ? CR.brass : CR.iron), 1);
  g.fillRoundedRect(x - w / 2 + 2, y - h / 2 + 2, w - 4, h - 4, 3);
  // Rust creeping in from the corners.
  g.fillStyle(col(CR.rust), 0.75);
  g.fillCircle(x - w / 2 + 5, y + h / 2 - 5, 4);
  g.fillCircle(x + w / 2 - 6, y - h / 2 + 4, 3);
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    g.fillStyle(col(CR.ironDark), 1);
    g.fillCircle(x + dx * (w / 2 - 5), y + dy * (h / 2 - 4.5), 1.4);
  }
  if (rust > 0) {
    g.fillStyle(col(CR.rustLit), 0.85);
    g.fillRect(x - w / 2 + 3, y + h / 2 - 5, (w - 6) * rust, 2.5);
  }
  if (selected) {
    g.lineStyle(2, col(CR.waterLit), 0.6 + 0.4 * Math.sin(t * 5));
    g.strokeRoundedRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, 5);
  }
}

/** The Rust wheel: five rusted sectors round the diver, the hovered one lit. */
export function drawRustWheel(g: Phaser.GameObjects.Graphics, col: CorrosionColorFn, x: number, y: number, n: number, hover: number, t: number, open: number): void {
  const r0 = 34 * open, r1 = 96 * open;
  g.fillStyle(col(CR.ironDark), 0.45 * open);
  g.fillCircle(x, y, r1 + 6);
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + (i - 0.5) * (TAU / n) + 0.04;
    const a1 = a0 + TAU / n - 0.08;
    const lit = i === hover;
    g.fillStyle(col(lit ? CR.rustLit : CR.rustDark), lit ? 0.95 : 0.8);
    g.beginPath();
    g.arc(x, y, r1, a0, a1);
    g.arc(x, y, r0, a1, a0, true);
    g.closePath();
    g.fillPath();
    g.lineStyle(lit ? 2.5 : 1.5, col(lit ? CR.brassLit : CR.iron), 0.9);
    g.strokePath();
  }
  g.lineStyle(2, col(CR.waterLit), 0.4 + 0.2 * Math.sin(t * 4));
  g.strokeCircle(x, y, r0 - 3);
}

/** A rust mark hovering over a body, for a rust that just fired. */
export function drawRustBurst(g: Phaser.GameObjects.Graphics, col: CorrosionColorFn, x: number, y: number, k: number, seed: number): void {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + seed;
    const d = 10 + k * 26;
    g.fillStyle(col(i % 2 ? CR.rust : CR.rustLit), 0.85 * (1 - k));
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 3 * (1 - k) + 0.8);
  }
  g.lineStyle(2, col(CR.rustLit), 0.7 * (1 - k));
  g.strokeCircle(x, y, 12 + k * 22);
}
