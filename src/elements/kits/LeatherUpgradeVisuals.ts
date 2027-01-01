import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { LEATHER, LeatherColorFn, drawCowBrand, frame, poly, rnd } from './LeatherVisuals';

/**
 * Art for Leather's five upgrades: the knots and the scorching tip on the whip, the flaming revolver and its
 * rounds, the slam and the burning scraps it leaves, and the branded steed. Painters only; `LeatherKit` owns the state.
 */

type G = Phaser.GameObjects.Graphics;
interface Pt { x: number; y: number }

/** A tongue of flame standing up from (x, y), `h` tall. */
function tongue(g: G, col: LeatherColorFn, x: number, y: number, h: number, t: number, ph: number, a: number): void {
  const sway = Math.sin(t * 10 + ph) * h * 0.18;
  const w = h * 0.34;
  g.fillStyle(col(LEATHER.ember), 0.85 * a);
  poly(g, [{ x: x - w, y }, { x: x - w * 0.8, y: y - h * 0.4 }, { x: x + sway, y: y - h }, { x: x + w * 0.8, y: y - h * 0.35 }, { x: x + w, y }]);
  g.fillStyle(col(LEATHER.flame), 0.95 * a);
  poly(g, [{ x: x - w * 0.6, y }, { x: x + sway * 0.7, y: y - h * 0.68 }, { x: x + w * 0.6, y }]);
  g.fillStyle(col(LEATHER.hot), a);
  poly(g, [{ x: x - w * 0.3, y }, { x: x + sway * 0.4, y: y - h * 0.36 }, { x: x + w * 0.3, y }]);
}

// ── Knotting (Click+) ────────────────────────────────────────────────────────

/** The knots: reddish turns of hide tied round the thong. Heated, they glow from the inside and smoke. */
export function drawKnots(g: G, col: LeatherColorFn, pts: Pt[], at: number[], heat: number, t: number): void {
  for (const i of at) {
    if (i <= 0 || i >= pts.length) continue;
    const p = pts[i];
    const ang = Math.atan2(p.y - pts[i - 1].y, p.x - pts[i - 1].x);
    const K = frame(p.x, p.y, ang);
    const r = 5.4 - i * 0.12;
    if (heat > 0) {
      g.fillStyle(col(LEATHER.ember), 0.4 * heat);
      g.fillCircle(p.x, p.y, r + 5 + Math.sin(t * 12 + i) * 1.5);
    }
    g.fillStyle(col(LEATHER.hideDeep), 1);
    g.fillCircle(p.x, p.y, r + 1.2);
    // Two lobes and the turn across them.
    for (const side of [-1, 1]) {
      const q = K(side * r * 0.42, side * r * 0.3);
      g.fillStyle(col(heat > 0 ? LEATHER.ember : LEATHER.bandana), 1);
      g.fillCircle(q.x, q.y, r * 0.72);
    }
    const a = K(-r * 0.35, r * 0.85), b = K(r * 0.35, -r * 0.85);
    g.lineStyle(2, col(heat > 0 ? LEATHER.hot : LEATHER.bandanaDark), 1);
    g.lineBetween(a.x, a.y, b.x, b.y);
    const hl = K(-r * 0.4, -r * 0.45);
    g.fillStyle(col(heat > 0 ? LEATHER.white : LEATHER.tan), 0.85);
    g.fillCircle(hl.x, hl.y, 1.1);
  }
}

/** The scorching tip (Brand Whip, or a whip dragged through burning scraps): white-hot braid with fire streaming off it. */
export function drawHotTip(g: G, col: LeatherColorFn, pts: Pt[], heat: number, t: number): void {
  const n = pts.length - 1;
  if (n < 4 || heat <= 0) return;
  for (let i = n - 3; i < n; i++) {
    const k = (i - (n - 4)) / 3;
    g.lineStyle(7 * k, col(LEATHER.ember), 0.45 * heat);
    g.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    g.lineStyle(2.4, col(k > 0.6 ? LEATHER.hot : LEATHER.flame), heat);
    g.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
  }
  const tip = pts[n];
  g.fillStyle(col(LEATHER.ember), 0.35 * heat);
  g.fillCircle(tip.x, tip.y, 12 + Math.sin(t * 18) * 2);
  for (let i = -1; i <= 1; i++) tongue(g, col, tip.x + i * 4, tip.y + 3, 13 - Math.abs(i) * 4, t, i * 2.1, heat);
}

/** The whip is heated and waiting for the next lash: a coil of it glowing in the hand. */
export function drawHotCoil(g: G, col: LeatherColorFn, x: number, y: number, t: number): void {
  for (let i = 0; i < 3; i++) {
    g.lineStyle(2.2, col(i === 2 ? LEATHER.hot : i ? LEATHER.ember : LEATHER.hideLight), 1);
    g.strokeEllipse(x + i - 1, y + 8 + i * 1.5, 15 - i * 3, 12 - i * 2);
  }
  tongue(g, col, x + 6, y + 9, 9, t, 1, 0.9);
}

// ── Hot Loads (E+) ───────────────────────────────────────────────────────────

/** Round a flaming revolver: a pinwheel of fire as wide as it burns. */
export function drawGunFire(g: G, col: LeatherColorFn, x: number, y: number, r: number, rot: number, t: number): void {
  g.fillStyle(col(LEATHER.ember), 0.2);
  g.fillCircle(x, y, r);
  for (let i = 0; i < 6; i++) {
    const a = rot + (i / 6) * TAU;
    const F = frame(x, y, a);
    const L = r * (0.95 + Math.sin(t * 15 + i * 2) * 0.12);
    g.fillStyle(col(i % 2 ? LEATHER.ember : LEATHER.flame), 0.8);
    poly(g, [F(r * 0.25, -3), F(r * 0.6, -r * 0.3), F(L, -r * 0.62), F(r * 0.75, -r * 0.05), F(r * 0.3, 4)]);
    g.fillStyle(col(LEATHER.hot), 0.85);
    poly(g, [F(r * 0.25, -1.5), F(L * 0.72, -r * 0.3), F(r * 0.35, 2)]);
  }
}

/** A flaming round: a white-hot slug in a teardrop of fire. */
export function drawFireBullet(g: G, col: LeatherColorFn, x: number, y: number, ang: number, t: number): void {
  const P = frame(x, y, ang);
  const w = Math.sin(t * 40 + x * 0.1) * 1.5;
  g.fillStyle(col(LEATHER.ember), 0.75);
  poly(g, [P(6, 0), P(1, -4.6), P(-9, -2.5), P(-22, w), P(-9, 2.5), P(1, 4.6)]);
  g.fillStyle(col(LEATHER.flame), 0.95);
  poly(g, [P(5, 0), P(0, -2.8), P(-13, w * 0.6), P(0, 2.8)]);
  g.fillStyle(col(LEATHER.white), 1);
  poly(g, [P(4, 0), P(0, -1.5), P(-4, 0), P(0, 1.5)]);
}

/** Alight, but not the brand's own blaze: a few low flames round the body. */
export function drawScorched(g: G, col: LeatherColorFn, x: number, y: number, r: number, t: number, a: number): void {
  for (let i = 0; i < 5; i++) {
    const k = i / 4 - 0.5;
    tongue(g, col, x + k * r * 1.7, y + r * 0.75 - Math.abs(k) * 6, 10 + Math.sin(t * 9 + i * 1.7) * 3, t, i * 1.3, 0.85 * a);
  }
}

// ── Lasso Slam (R+) ──────────────────────────────────────────────────────────

/** They hit the ground: cracked earth, a ring of dust, and torn hide thrown up on fire. */
export function drawSlam(g: G, col: LeatherColorFn, x: number, y: number, k: number, seed: number): void {
  const a = 1 - k;
  g.fillStyle(col(LEATHER.hideDeep), 0.45 * a);
  g.fillEllipse(x, y + 8, 78, 36);
  g.lineStyle(2.4, col(LEATHER.char), a);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU + rnd(seed, i) * 0.5;
    const L = 26 + rnd(seed, i + 8) * 24;
    const c = Math.cos(ang), s = Math.sin(ang) * 0.55;
    const kx = x + c * L * 0.5 - s * 5, ky = y + 8 + s * L * 0.5 + c * 5;
    g.lineBetween(x, y + 8, kx, ky);
    g.lineBetween(kx, ky, x + c * L, y + 8 + s * L);
  }
  g.lineStyle(6 * a + 1, col(LEATHER.tan), 0.7 * a);
  g.strokeEllipse(x, y + 8, 40 + k * 100, 20 + k * 50);
  for (let i = 0; i < 9; i++) {
    const ang = rnd(seed, i + 20) * TAU;
    const d = k * (34 + rnd(seed, i + 30) * 30);
    const up = Math.sin(k * Math.PI) * (20 + rnd(seed, i + 40) * 22);
    const P = frame(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.6 - up, ang + k * 9);
    g.fillStyle(col(i % 2 ? LEATHER.hide : LEATHER.ember), a);
    poly(g, [P(-4, -2.5), P(3, -3), P(4.5, 1.5), P(-2.5, 3)]);
  }
}

/** One burning scrap of hide on the floor: a torn, stitched patch curling at the edges, with a fire on it. */
export function drawScrap(g: G, col: LeatherColorFn, s: { x: number; y: number; r: number; rot: number; seed: number }, t: number, grow: number, life: number): void {
  const r = s.r * grow;
  const F = frame(s.x, s.y, s.rot);
  const edge = (k: number): Pt[] => Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU;
    const d = r * k * (0.72 + rnd(s.seed, i) * 0.45);
    return F(Math.cos(a) * d, Math.sin(a) * d * 0.72);
  });
  g.fillStyle(col(LEATHER.ember), 0.18 * life);
  g.fillEllipse(s.x, s.y, r * 3.4, r * 2.3);
  g.fillStyle(col(LEATHER.char), life);
  poly(g, edge(1.15));
  g.fillStyle(col(LEATHER.hide), life);
  poly(g, edge(0.86));
  // The burning rim, and stitches across the middle.
  const rim = edge(1.02);
  g.lineStyle(1.6, col(LEATHER.flame), (0.65 + Math.sin(t * 9 + s.seed) * 0.3) * life);
  for (let i = 0; i < rim.length; i++) g.lineBetween(rim[i].x, rim[i].y, rim[(i + 1) % rim.length].x, rim[(i + 1) % rim.length].y);
  g.lineStyle(1, col(LEATHER.stitch), 0.7 * life);
  for (let i = -1; i <= 1; i++) { const a = F(i * r * 0.4 - 1.5, -2), b = F(i * r * 0.4 + 1.5, 2); g.lineBetween(a.x, a.y, b.x, b.y); }
  for (let i = 0; i < 3; i++) {
    const p = F((i - 1) * r * 0.55, (rnd(s.seed, i + 9) - 0.5) * r * 0.6);
    tongue(g, col, p.x, p.y, (12 + rnd(s.seed, i + 12) * 7 + Math.sin(t * 8 + i + s.seed) * 2.5) * grow * (0.4 + 0.6 * life), t, s.seed + i * 1.9, life);
  }
}

// ── Iron Horse (Q+) ──────────────────────────────────────────────────────────

/** Over a branded steed: the longhorn burning on its rump, fire for a mane, and flame off every hoof. */
export function drawSteedBrand(g: G, col: LeatherColorFn, x: number, y: number, ang: number, t: number, appear: number): void {
  const s = Phaser.Math.Clamp(appear, 0, 1);
  if (s <= 0) return;
  const P = frame(x, y, ang);
  // Speed streaks behind.
  for (let i = -2; i <= 2; i++) {
    const L = 26 + Math.sin(t * 17 + i * 2.2) * 12;
    const a = P(-46, i * 8), b = P(-46 - L, i * 9);
    g.lineStyle(3 - Math.abs(i) * 0.7, col(i % 2 ? LEATHER.ember : LEATHER.flame), 0.7 * s);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }
  for (const [f, d] of [[24, -17], [24, 17], [-20, -17], [-20, 17]]) {
    const p = P(f + Math.sin(t * 14 + f + d) * 7, d);
    tongue(g, col, p.x, p.y + 3, 12 * s, t, f + d, 0.9);
  }
  for (let i = 0; i < 6; i++) { const p = P(26 + i * 5, 0); tongue(g, col, p.x, p.y + 2, (15 - i) * s, t, i * 1.4, 0.95); }
  const rump = P(-27, 0);
  g.fillStyle(col(LEATHER.ember), 0.3 * s);
  g.fillCircle(rump.x, rump.y, 15);
  drawCowBrand(g, col, rump.x, rump.y, 0.62 * s, ang + Math.PI / 2, 1, 0.7 + Math.sin(t * 6) * 0.3);
}
